import { waitUntil } from '@vercel/functions';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { extractNormalizedDomain } from '../../utils/domain.js';
import { assertOwnedRecord } from '../../utils/ownership.js';
import { recordActivity } from '../activity.service.js';
import { qualifyDiscoveredCompanyWithGemini } from '../ai/gemini.service.js';
import { getOrCreateDefaultIcp } from '../research/icp.service.js';
import { classifyIcpFit, classifyLeadPriority } from '../research/scoringEngine.js';
import { collectDiscoveryCandidates } from './discoveryCollector.js';

function clampScore(value) {
  return Math.min(100, Math.max(0, Math.round(Number(value) || 0)));
}

function parseTargetUrlsArray(raw) {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(/[\n,]+/);
  return items.map((s) => s.trim()).filter(Boolean).slice(0, 10);
}

function splitFullName(fullName, fallbackCompanyName) {
  const cleaned = String(fullName || '').trim();
  if (!cleaned) {
    return {
      firstName: fallbackCompanyName.slice(0, 75),
      lastName: 'Buying Team',
    };
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0].slice(0, 80), lastName: 'Contact' };
  }
  return {
    firstName: parts[0].slice(0, 80),
    lastName: parts.slice(1).join(' ').slice(0, 80),
  };
}

export function computeProspectConfidence({ sources = [], verifiedFacts = [], unknownInformation = [] }) {
  let score = 20;
  const officialCount = sources.filter((s) => s.sourceType === 'OFFICIAL_WEBSITE').length;
  const searchCount = sources.filter((s) => s.sourceType === 'WEB_SEARCH').length;

  if (officialCount >= 2) score += 35;
  else if (officialCount === 1) score += 22;
  if (searchCount >= 1) score += 15;
  if (verifiedFacts.length >= 3) score += 15;
  else if (verifiedFacts.length >= 1) score += 8;
  if (unknownInformation.length >= 5) score -= 10;

  score = clampScore(score);
  const level = score >= 75 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW';
  return { confidenceScore: score, confidenceLevel: level };
}

async function attachDuplicateMetadata(userId, prospects) {
  if (!prospects.length) return [];

  const [companies, leads] = await Promise.all([
    prisma.company.findMany({
      where: { userId },
      select: { id: true, name: true, website: true, normalizedDomain: true },
    }),
    prisma.lead.findMany({
      where: { userId },
      select: { id: true, companyId: true, email: true },
    }),
  ]);

  const byDomain = new Map();
  const byName = new Map();
  for (const comp of companies) {
    const dom = comp.normalizedDomain || extractNormalizedDomain(comp.website);
    if (dom) byDomain.set(dom, comp);
    if (comp.name) byName.set(comp.name.trim().toLowerCase(), comp);
  }

  const leadByCompanyId = new Map();
  const leadByEmail = new Map();
  for (const lead of leads) {
    if (lead.companyId && !leadByCompanyId.has(lead.companyId)) {
      leadByCompanyId.set(lead.companyId, lead);
    }
    if (lead.email) {
      leadByEmail.set(lead.email.trim().toLowerCase(), lead);
    }
  }

  return prospects.map((p) => {
    const domain = p.normalizedDomain || extractNormalizedDomain(p.website);
    const matchedCompany =
      (domain ? byDomain.get(domain) : null) ||
      byName.get(p.companyName.trim().toLowerCase()) ||
      null;
    const matchedLeadByEmail = p.contactEmail
      ? leadByEmail.get(p.contactEmail.trim().toLowerCase())
      : null;
    const matchedLeadByCompany = matchedCompany ? leadByCompanyId.get(matchedCompany.id) : null;
    const existingLead = matchedLeadByEmail || matchedLeadByCompany || null;

    return {
      ...p,
      workspaceDuplicate: {
        exists: Boolean(p.savedLeadId || matchedCompany || existingLead),
        existingCompanyId: p.savedCompanyId || matchedCompany?.id || null,
        existingLeadId: p.savedLeadId || existingLead?.id || null,
        reason: p.savedLeadId
          ? 'Saved from this discovery job'
          : matchedCompany
            ? `Company already exists in workspace (${matchedCompany.name})`
            : matchedLeadByEmail
              ? 'Contact email already exists in workspace'
              : null,
      },
    };
  });
}

async function executeDiscoveryPipeline(jobId, userId, criteria, icpProfile, deps = {}) {
  try {
    await prisma.discoveryJob.update({
      where: { id: jobId },
      data: {
        status: 'SEARCHING',
        progressPct: 25,
        stageMessage: `Discovering and verifying public company websites for "${criteria.industry}"...`,
        startedAt: new Date(),
      },
    });

    const collected = await collectDiscoveryCandidates(criteria, deps.collectorDeps);
    const candidates = collected.verifiedCandidates || [];

    if (candidates.length === 0) {
      await prisma.discoveryJob.update({
        where: { id: jobId },
        data: {
          status: 'COMPLETED',
          progressPct: 100,
          providerUsed: collected.providerUsed,
          searchProviderStatus: collected.searchProviderStatus,
          modelUsed: collected.modelUsed,
          totalCandidatesFound: 0,
          totalQualified: 0,
          stageMessage:
            'No live public company websites passed verification for these criteria. Try broader terms, add explicit Target Website URLs, or configure an external search provider.',
          completedAt: new Date(),
        },
      });
      return;
    }

    await prisma.discoveryJob.update({
      where: { id: jobId },
      data: {
        status: 'QUALIFYING',
        progressPct: 50,
        providerUsed: collected.providerUsed,
        searchProviderStatus: collected.searchProviderStatus,
        stageMessage: `Found ${candidates.length} verified website(s). Running Gemini ICP qualification...`,
      },
    });

    const qualifyFn = deps.qualifyFn || qualifyDiscoveredCompanyWithGemini;
    let modelUsed = collected.modelUsed || null;
    let totalQualified = 0;

    for (let idx = 0; idx < candidates.length; idx++) {
      const cand = candidates[idx];
      const pct = Math.min(95, 50 + Math.round(((idx + 1) / candidates.length) * 42));

      await prisma.discoveryJob.update({
        where: { id: jobId },
        data: {
          progressPct: pct,
          stageMessage: `Qualifying ${cand.companyName} (${idx + 1}/${candidates.length}) against "${icpProfile.name}"...`,
        },
      });

      const qualified = await qualifyFn(
        {
          candidate: cand,
          sources: cand.sources,
          criteria,
          icpProfile,
        },
        deps.geminiDeps
      );
      modelUsed = qualified.modelUsed || modelUsed;
      const q = qualified.qualification;

      const qualificationScore = clampScore(q.qualificationScore);
      const icpClass = classifyIcpFit(qualificationScore, icpProfile);
      const qualificationStatus =
        qualificationScore >= (icpProfile.minModerateFitScore ?? 60) ? 'QUALIFIED' : 'UNQUALIFIED';
      if (qualificationStatus === 'QUALIFIED') totalQualified += 1;

      const { confidenceScore, confidenceLevel } = computeProspectConfidence({
        sources: cand.sources,
        verifiedFacts: q.verifiedFacts,
        unknownInformation: q.unknownInformation,
      });

      const storedSources = cand.sources.map((src) => ({
        title: src.title,
        url: src.url,
        domain: src.domain || cand.domain,
        snippet: src.snippet || null,
        sourceType: src.sourceType || 'OFFICIAL_WEBSITE',
        fetchedAt: src.fetchedAt || new Date().toISOString(),
      }));

      await prisma.discoveredProspect.create({
        data: {
          jobId,
          userId,
          companyName: cand.companyName,
          website: cand.website,
          normalizedDomain: cand.domain,
          industry: q.companyProfile.industry || criteria.industry,
          location: q.companyProfile.location || criteria.location || null,
          country: q.companyProfile.country || null,
          companySize: q.companyProfile.companySize || null,
          verifiedSummary: q.verifiedSummary,
          verifiedFacts: q.verifiedFacts,
          unknownInformation: q.unknownInformation,
          sources: storedSources,
          contactEmail: cand.publicEmails?.[0] || null,
          qualificationScore,
          qualificationStatus,
          icpClassification: icpClass.enumValue,
          industryRelevanceScore: clampScore(q.industryRelevanceScore),
          industryRelevanceReason: q.industryRelevanceReason,
          companyFitScore: clampScore(q.companyFitScore),
          companyFitReason: q.companyFitReason,
          potentialBusinessNeeds: q.potentialBusinessNeeds,
          qualificationReason: q.qualificationReason,
          confidenceLevel,
          confidenceScore,
          recommendedNextAction: q.recommendedNextAction,
        },
      });
    }

    await prisma.discoveryJob.update({
      where: { id: jobId },
      data: {
        status: 'COMPLETED',
        progressPct: 100,
        modelUsed,
        totalCandidatesFound: candidates.length,
        totalQualified,
        stageMessage: `Discovered ${candidates.length} verified prospect(s) (${totalQualified} qualified against ICP).`,
        completedAt: new Date(),
      },
    });

    await recordActivity({
      userId,
      action: 'AI lead discovery completed',
      description: `Discovered ${candidates.length} companies for "${criteria.industry}" (${totalQualified} qualified).`,
      entityType: 'DiscoveryJob',
      entityId: jobId,
      status: 'SUCCESS',
      metadata: { providerUsed: collected.providerUsed, modelUsed },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Discovery pipeline encountered an unexpected error.';

    await prisma.discoveryJob
      .update({
        where: { id: jobId },
        data: {
          status: 'FAILED',
          progressPct: 100,
          errorMessage: message,
          stageMessage: 'Lead discovery failed.',
          completedAt: new Date(),
        },
      })
      .catch(() => {});

    await recordActivity({
      userId,
      action: 'AI lead discovery failed',
      description: `Discovery failed for "${criteria.industry}": ${message}`,
      entityType: 'DiscoveryJob',
      entityId: jobId,
      status: 'ERROR',
    }).catch(() => {});
  }
}

export async function startDiscoveryJob(userId, payload, deps = {}) {
  const existingActive = await prisma.discoveryJob.findFirst({
    where: {
      userId,
      status: { in: ['PENDING', 'SEARCHING', 'QUALIFYING'] },
    },
    include: {
      prospects: { orderBy: { qualificationScore: 'desc' } },
      icpProfile: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existingActive) {
    const annotated = await attachDuplicateMetadata(userId, existingActive.prospects);
    return {
      job: { ...existingActive, prospects: annotated },
      duplicatePrevented: true,
    };
  }

  const icpProfile = await getOrCreateDefaultIcp(userId);
  const targetUrls = parseTargetUrlsArray(payload.targetUrls);

  const job = await prisma.discoveryJob.create({
    data: {
      userId,
      icpProfileId: icpProfile.id,
      industry: payload.industry.trim(),
      location: payload.location?.trim() || null,
      companySize: payload.companySize?.trim() || null,
      keywords: payload.keywords?.trim() || null,
      targetUrls,
      maxResults: Number(payload.maxResults) || 5,
      status: 'PENDING',
      progressPct: 10,
      stageMessage: 'Queued lead discovery job...',
    },
    include: {
      icpProfile: { select: { id: true, name: true } },
    },
  });

  const runner = executeDiscoveryPipeline(
    job.id,
    userId,
    {
      industry: job.industry,
      location: job.location,
      companySize: job.companySize,
      keywords: job.keywords,
      targetUrls: job.targetUrls,
      maxResults: job.maxResults,
    },
    icpProfile,
    deps
  );

  if (deps.awaitCompletion) {
    await runner;
    const completed = await getDiscoveryJobById(userId, job.id);
    return { job: completed, duplicatePrevented: false };
  }

  const guarded = runner.catch(() => {});
  if (env.isVercel) {
    waitUntil(guarded);
  }
  return {
    job: { ...job, prospects: [] },
    duplicatePrevented: false,
  };
}

export async function listDiscoveryJobs(userId, query = {}) {
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const items = await prisma.discoveryJob.findMany({
    where: { userId },
    include: {
      icpProfile: { select: { id: true, name: true } },
      _count: { select: { prospects: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return { items };
}

export async function getDiscoveryJobById(userId, jobId) {
  const job = await prisma.discoveryJob.findFirst({
    where: { id: jobId, userId },
    include: {
      icpProfile: { select: { id: true, name: true } },
      prospects: {
        orderBy: [{ qualificationScore: 'desc' }, { createdAt: 'asc' }],
      },
    },
  });

  if (!job) {
    await assertOwnedRecord(prisma.discoveryJob, jobId, userId, 'Discovery Job');
  }

  const annotatedProspects = await attachDuplicateMetadata(userId, job.prospects);
  return {
    ...job,
    prospects: annotatedProspects,
  };
}

export async function deleteDiscoveryJob(userId, jobId) {
  await assertOwnedRecord(prisma.discoveryJob, jobId, userId, 'Discovery Job');
  await prisma.discoveryJob.delete({ where: { id: jobId } });
}

export async function dismissProspect(userId, prospectId) {
  await assertOwnedRecord(prisma.discoveredProspect, prospectId, userId, 'Discovered Prospect');
  const updated = await prisma.discoveredProspect.update({
    where: { id: prospectId },
    data: { status: 'DISMISSED' },
  });
  const [annotated] = await attachDuplicateMetadata(userId, [updated]);
  return annotated;
}

export async function saveProspectToWorkspace(userId, prospectId, overrides = {}) {
  const prospect = await assertOwnedRecord(
    prisma.discoveredProspect,
    prospectId,
    userId,
    'Discovered Prospect'
  );

  if (prospect.status === 'SAVED' || prospect.savedLeadId) {
    throw new AppError(
      'This discovered prospect has already been saved to your workspace.',
      409,
      'DUPLICATE_PROSPECT'
    );
  }

  if (overrides.campaignId) {
    await assertOwnedRecord(prisma.campaign, overrides.campaignId, userId, 'Campaign');
  }

  const domain = prospect.normalizedDomain || extractNormalizedDomain(prospect.website);
  const contactEmail = overrides.contactEmail?.trim() || prospect.contactEmail || null;
  const { firstName, lastName } = splitFullName(
    overrides.contactName ?? prospect.contactName,
    prospect.companyName
  );
  const jobTitle = overrides.contactRole?.trim() || prospect.contactRole || null;

  if (contactEmail) {
    const dupEmailLead = await prisma.lead.findFirst({
      where: {
        userId,
        email: { equals: contactEmail, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (dupEmailLead) {
      throw new AppError(
        `A lead with email "${contactEmail}" already exists in your workspace.`,
        409,
        'DUPLICATE_LEAD'
      );
    }
  }

  const existingCompany = await prisma.company.findFirst({
    where: {
      userId,
      OR: [
        ...(domain ? [{ normalizedDomain: domain }] : []),
        { name: { equals: prospect.companyName, mode: 'insensitive' } },
      ],
    },
  });

  if (existingCompany) {
    const dupCompanyLead = await prisma.lead.findFirst({
      where: {
        userId,
        companyId: existingCompany.id,
        OR: [
          {
            AND: [
              { firstName: { equals: firstName, mode: 'insensitive' } },
              { lastName: { equals: lastName, mode: 'insensitive' } },
            ],
          },
          { source: 'AI Lead Discovery' },
        ],
      },
      select: { id: true },
    });

    if (dupCompanyLead) {
      throw new AppError(
        `A discovered lead for "${existingCompany.name}" already exists in your workspace.`,
        409,
        'DUPLICATE_LEAD'
      );
    }
  }

  const formattedSources = Array.isArray(prospect.sources)
    ? prospect.sources.slice(0, 5).map((s) => ({
        label: s.title || s.url,
        url: s.url,
      }))
    : [];

  const targetLeadStatus =
    overrides.leadStatus ||
    (prospect.qualificationStatus === 'QUALIFIED' ? 'QUALIFIED' : 'NEW');

  const result = await prisma.$transaction(
    async (tx) => {
      const company =
        existingCompany ||
        (await tx.company.create({
          data: {
            userId,
            name: prospect.companyName,
            website: prospect.website,
            normalizedDomain: domain,
            industry: prospect.industry,
            location: prospect.location,
            country: prospect.country,
            companySize: prospect.companySize,
            description: prospect.verifiedSummary,
            painPoints: Array.isArray(prospect.potentialBusinessNeeds)
              ? prospect.potentialBusinessNeeds.map((n) => n.need).filter(Boolean).slice(0, 5)
              : [],
            automationOpportunities: prospect.recommendedNextAction,
            researchStatus: 'PENDING',
            sources: formattedSources,
          },
        }));

      const lead = await tx.lead.create({
        data: {
          userId,
          companyId: company.id,
          campaignId: overrides.campaignId || null,
          firstName,
          lastName,
          email: contactEmail,
          jobTitle,
          linkedinUrl: prospect.linkedinUrl || null,
          leadScore: prospect.qualificationScore,
          priorityLevel: classifyLeadPriority(prospect.qualificationScore).enumValue,
          qualificationStatus: prospect.qualificationStatus,
          leadStatus: targetLeadStatus,
          source: 'AI Lead Discovery',
          qualificationExplanation: prospect.qualificationReason,
          notes:
            overrides.notes?.trim() ||
            `Discovered via Phase 5 AI Lead Discovery. Recommended Next Action: ${prospect.recommendedNextAction || 'Review and enrich contact.'}`,
        },
        include: { company: true, campaign: true },
      });

      const updatedProspect = await tx.discoveredProspect.update({
        where: { id: prospect.id },
        data: {
          status: 'SAVED',
          savedCompanyId: company.id,
          savedLeadId: lead.id,
          savedAt: new Date(),
          ...(overrides.contactName ? { contactName: overrides.contactName.trim() } : {}),
          ...(overrides.contactRole ? { contactRole: overrides.contactRole.trim() } : {}),
          ...(contactEmail ? { contactEmail } : {}),
        },
      });

      return { company, lead, prospect: updatedProspect };
    },
    { maxWait: 10000, timeout: 15000 }
  );

  await recordActivity({
    userId,
    action: 'Discovered lead saved',
    description: `Saved discovered prospect ${result.company.name} (Score ${result.lead.leadScore}/100) to workspace.`,
    entityType: 'Lead',
    entityId: result.lead.id,
    status: 'SUCCESS',
  });

  const [annotatedProspect] = await attachDuplicateMetadata(userId, [result.prospect]);
  return {
    ...result,
    prospect: annotatedProspect,
  };
}
