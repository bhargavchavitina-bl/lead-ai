import { waitUntil } from '@vercel/functions';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { assertOwnedRecord } from '../../utils/ownership.js';
import { recordActivity } from '../activity.service.js';
import { analyzeCompanyWithGemini } from '../ai/gemini.service.js';
import { getOrCreateDefaultIcp } from './icp.service.js';
import { collectCompanyResearchEvidence } from './providers/researchCollector.js';
import { evaluateIcpAndLeadScore } from './scoringEngine.js';

const ACTIVE_STATUSES = ['PENDING', 'COLLECTING_INFO', 'ANALYZING'];
const STALE_JOB_MS = 5 * 60 * 1000;
const inFlightJobs = new Map();

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
]);

function inferWebsiteFromEmail(email) {
  if (!email || !email.includes('@')) return null;
  const domain = email.split('@')[1]?.trim().toLowerCase();
  if (!domain || FREE_EMAIL_DOMAINS.has(domain) || domain === 'example.com') {
    return null;
  }
  return `https://${domain}`;
}

function isUnknownPlaceholder(value) {
  if (!value) return true;
  const trimmed = String(value).trim().toLowerCase();
  return !trimmed || trimmed === 'unknown' || trimmed === 'unavailable' || trimmed === 'n/a';
}

function deriveCompanyLegacyUpdate(company, overview, analysis, sources) {
  const data = {
    researchStatus: 'COMPLETED',
    lastResearchedAt: new Date(),
    description: overview.description || company.description,
    businessModel:
      !isUnknownPlaceholder(overview.businessModel)
        ? overview.businessModel
        : company.businessModel,
    technologies:
      Array.isArray(overview.technologies) && overview.technologies.length > 0
        ? overview.technologies
        : company.technologies,
    painPoints:
      Array.isArray(analysis.painPointHypotheses) && analysis.painPointHypotheses.length > 0
        ? analysis.painPointHypotheses.map((p) => `${p.hypothesis} (${p.whyItMayExist})`)
        : company.painPoints,
    automationOpportunities:
      Array.isArray(analysis.automationOpportunities) && analysis.automationOpportunities.length > 0
        ? analysis.automationOpportunities
            .map((o) => `${o.title}: ${o.description}`)
            .join(' | ')
        : company.automationOpportunities,
    sources: sources.map((src) => ({
      label: src.title,
      url: src.url,
      sourceType: src.sourceType,
    })),
  };

  if (isUnknownPlaceholder(company.industry) && !isUnknownPlaceholder(overview.industry)) {
    data.industry = overview.industry;
  }
  if (isUnknownPlaceholder(company.companySize) && !isUnknownPlaceholder(overview.companySize)) {
    data.companySize = overview.companySize;
  }
  if (
    isUnknownPlaceholder(company.location) &&
    Array.isArray(overview.locations) &&
    overview.locations.length > 0 &&
    !isUnknownPlaceholder(overview.locations[0])
  ) {
    data.location = overview.locations[0];
  }

  return data;
}

const REPORT_INCLUDE = {
  company: {
    select: {
      id: true,
      name: true,
      website: true,
      industry: true,
      location: true,
      country: true,
      companySize: true,
      researchStatus: true,
      lastResearchedAt: true,
    },
  },
  lead: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      jobTitle: true,
      leadScore: true,
      qualificationStatus: true,
      leadStatus: true,
    },
  },
  icpProfile: {
    select: {
      id: true,
      name: true,
      minHighFitScore: true,
      minModerateFitScore: true,
      minLowFitScore: true,
    },
  },
  sources: {
    orderBy: [{ sourceType: 'asc' }, { fetchedAt: 'asc' }],
  },
};

async function runResearchPipeline(reportId, userId, deps = {}) {
  let completedSaved = false;
  try {
    const report = await prisma.researchReport.findFirst({
      where: { id: reportId, userId },
      include: {
        company: true,
        lead: true,
        icpProfile: true,
      },
    });

    if (!report || !report.company) {
      return null;
    }

    const icpProfile = report.icpProfile || (await getOrCreateDefaultIcp(userId));

    // Stage 1: Collecting public information
    await prisma.researchReport.update({
      where: { id: reportId },
      data: {
        status: 'COLLECTING_INFO',
        stageMessage: 'Fetching official website pages and configured public sources...',
        startedAt: report.startedAt || new Date(),
      },
    });

    await prisma.company.update({
      where: { id: report.companyId },
      data: { researchStatus: 'IN_PROGRESS' },
    });

    const collector = deps.collectEvidence || collectCompanyResearchEvidence;
    const evidence = await collector(
      { company: report.company, lead: report.lead },
      deps.collectorDeps
    );

    // Stage 2: Gemini AI analysis
    await prisma.researchReport.update({
      where: { id: reportId },
      data: {
        status: 'ANALYZING',
        stageMessage: 'Analyzing gathered evidence with Gemini AI & evaluating ICP criteria...',
        providerUsed: evidence.searchProviderConfigured
          ? `official_website+${evidence.searchProvider}`
          : 'official_website_only',
        searchProviderStatus: evidence.searchProviderStatus,
      },
    });

    const analyzer = deps.analyzeWithGemini || analyzeCompanyWithGemini;
    const { modelUsed, analysis } = await analyzer(
      { company: report.company, evidence, icpProfile },
      deps.geminiDeps
    );

    const scoring = evaluateIcpAndLeadScore({
      analysis,
      evidence,
      icpProfile,
    });

    const overviewWithMeta = {
      ...analysis.companyOverview,
      websiteFetchStatus: evidence.websiteFetchStatus,
      websiteErrors: evidence.websiteErrors,
      searchProvider: evidence.searchProvider,
      searchProviderStatus: evidence.searchProviderStatus,
      searchNote: evidence.searchNote,
      evidenceQualityScore: evidence.evidenceQualityScore,
    };

    const inferencesSummary = {
      painPointCount: analysis.painPointHypotheses.length,
      opportunityCount: analysis.automationOpportunities.length,
      verifiedFactsCount: analysis.verifiedFacts.length,
      unknownFieldsCount: analysis.unknownInformation.length,
      note: 'Verified facts are linked directly to cited sources. Pain points and AI opportunities represent structured hypotheses derived from available evidence.',
    };

    // Stage 3: Save report, citations, and sync Company & Lead state atomically in one batch
    const targetQualificationStatus =
      scoring.overallIcpScore >= (icpProfile.minModerateFitScore ?? 60)
        ? 'QUALIFIED'
        : 'UNQUALIFIED';
    const scoreSummary =
      `${scoring.icpEvaluation.classificationLabel} (${scoring.overallIcpScore}/100 ICP, ` +
      `${scoring.overallLeadScore}/100 Lead Score, ${scoring.confidenceLevel} confidence). ` +
      (analysis.icpSignals.qualificationReasons[0] || scoring.leadScoreBreakdown.calculationExplanation);

    const txOps = [
      prisma.researchSource.deleteMany({ where: { reportId } }),
      ...(evidence.sources.length > 0
        ? [
            prisma.researchSource.createMany({
              data: evidence.sources.map((src) => ({
                reportId,
                userId,
                title: String(src.title || src.url).slice(0, 250),
                url: String(src.url).slice(0, 1000),
                domain: src.domain || null,
                snippet: src.snippet ? String(src.snippet).slice(0, 1000) : null,
                sourceType: src.sourceType || 'OFFICIAL_WEBSITE',
                publishedAt:
                  src.publishedAt && !Number.isNaN(Date.parse(src.publishedAt))
                    ? new Date(src.publishedAt)
                    : null,
                fetchedAt:
                  src.fetchedAt && !Number.isNaN(Date.parse(src.fetchedAt))
                    ? new Date(src.fetchedAt)
                    : new Date(),
              })),
            }),
          ]
        : []),
      prisma.company.update({
        where: { id: report.companyId },
        data: deriveCompanyLegacyUpdate(
          report.company,
          analysis.companyOverview,
          analysis,
          evidence.sources
        ),
      }),
      ...(report.leadId && report.lead
        ? [
            prisma.lead.update({
              where: { id: report.leadId },
              data: {
                leadScore: scoring.overallLeadScore,
                qualificationStatus: targetQualificationStatus,
                leadStatus:
                  report.lead.leadStatus === 'NEW' || report.lead.leadStatus === 'RESEARCHING'
                    ? targetQualificationStatus === 'QUALIFIED'
                      ? 'QUALIFIED'
                      : 'UNQUALIFIED'
                    : report.lead.leadStatus,
                qualificationExplanation: scoreSummary,
                lastActivityAt: new Date(),
              },
            }),
          ]
        : [
            prisma.lead.updateMany({
              where: { companyId: report.companyId, userId },
              data: {
                leadScore: scoring.overallLeadScore,
                qualificationStatus: targetQualificationStatus,
                qualificationExplanation: scoreSummary,
                lastActivityAt: new Date(),
              },
            }),
          ]),
      prisma.researchReport.update({
        where: { id: reportId },
        data: {
          status: 'COMPLETED',
          stageMessage: 'Research report saved and qualification scores updated.',
          errorMessage: null,
          modelUsed,
          companyOverview: overviewWithMeta,
          verifiedFacts: analysis.verifiedFacts,
          inferencesSummary,
          unknownInformation: analysis.unknownInformation,
          painPointHypotheses: analysis.painPointHypotheses,
          automationOpportunities: analysis.automationOpportunities,
          decisionMakerRoles: analysis.decisionMakerRoles,
          icpEvaluation: scoring.icpEvaluation,
          leadScoreBreakdown: scoring.leadScoreBreakdown,
          overallIcpScore: scoring.overallIcpScore,
          icpClassification: scoring.icpClassification,
          overallLeadScore: scoring.overallLeadScore,
          confidenceLevel: scoring.confidenceLevel,
          confidenceScore: scoring.confidenceScore,
          positiveSignals: analysis.icpSignals.positiveBuyingSignals,
          negativeSignals: analysis.icpSignals.negativeSignalsOrRisks,
          recommendedOutreachAngle: analysis.recommendedOutreachAngle,
          suggestedNextAction: analysis.suggestedNextAction,
          completedAt: new Date(),
        },
        include: REPORT_INCLUDE,
      }),
    ];

    const txResults = await prisma.$transaction(txOps);
    const completedReport = txResults[txResults.length - 1];
    completedSaved = true;

    await recordActivity({
      userId,
      action: 'AI research completed',
      description: `Completed Gemini research for ${report.company.name}: Lead Score ${scoring.overallLeadScore}/100, ICP ${scoring.overallIcpScore}/100 (${scoring.confidenceLevel} confidence).`,
      entityType: 'ResearchReport',
      entityId: completedReport.id,
      status: 'SUCCESS',
      agentName: 'Phase 4 Research Engine',
    }).catch(() => {});

    return completedReport;
  } catch (err) {
    if (completedSaved) {
      return prisma.researchReport
        .findFirst({ where: { id: reportId, userId }, include: REPORT_INCLUDE })
        .catch(() => null);
    }
    const safeMessage =
      err instanceof AppError
        ? err.message
        : 'Research failed due to an unexpected processing error.';

    logger.error('Research job failed', {
      reportId,
      code: err?.code || 'RESEARCH_FAILED',
      message: safeMessage,
    });

    const failedReport = await prisma.researchReport
      .update({
        where: { id: reportId },
        data: {
          status: 'FAILED',
          stageMessage: 'Research failed. Review the error and retry when ready.',
          errorMessage: safeMessage,
          completedAt: new Date(),
        },
        include: REPORT_INCLUDE,
      })
      .catch(() => null);

    // Restore Company researchStatus to PENDING if no prior completed report exists
    if (failedReport?.companyId) {
      const priorCompleted = await prisma.researchReport.count({
        where: { companyId: failedReport.companyId, userId, status: 'COMPLETED' },
      });
      await prisma.company
        .update({
          where: { id: failedReport.companyId },
          data: { researchStatus: priorCompleted > 0 ? 'COMPLETED' : 'PENDING' },
        })
        .catch(() => {});
    }

    await recordActivity({
      userId,
      action: 'AI research failed',
      description: `Research failed: ${safeMessage}`,
      entityType: 'ResearchReport',
      entityId: reportId,
      status: 'ERROR',
      agentName: 'Phase 4 Research Engine',
    }).catch(() => {});

    return failedReport;
  } finally {
    inFlightJobs.delete(reportId);
  }
}

async function createAndRunResearchJob(
  { userId, company, leadId = null, icpProfileId = null, forceRerun = false },
  deps = {}
) {
  if (!env.geminiApiKey && !deps.geminiDeps?.client && !deps.analyzeWithGemini) {
    throw new AppError(
      'GEMINI_API_KEY is not configured in server/.env. Configure Gemini credentials before running AI research.',
      503,
      'GEMINI_NOT_CONFIGURED'
    );
  }

  // Prevent duplicate active jobs for the same company/user
  const existingActive = await prisma.researchReport.findFirst({
    where: {
      userId,
      companyId: company.id,
      status: { in: ACTIVE_STATUSES },
    },
    include: REPORT_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });

  if (existingActive) {
    const ageMs = Date.now() - new Date(existingActive.updatedAt).getTime();
    if (ageMs < STALE_JOB_MS && !forceRerun) {
      return { report: existingActive, duplicatePrevented: true };
    }
    // Mark stale orphaned job as failed before creating a clean retry
    if (ageMs >= STALE_JOB_MS) {
      await prisma.researchReport.update({
        where: { id: existingActive.id },
        data: {
          status: 'FAILED',
          errorMessage: 'Previous research job timed out before completion.',
          stageMessage: 'Marked failed due to timeout.',
          completedAt: new Date(),
        },
      });
    }
  }

  const icpProfile = icpProfileId
    ? await assertOwnedRecord(prisma.icpProfile, icpProfileId, userId, 'ICP Profile')
    : await getOrCreateDefaultIcp(userId);

  const report = await prisma.researchReport.create({
    data: {
      userId,
      companyId: company.id,
      leadId,
      icpProfileId: icpProfile.id,
      status: 'PENDING',
      stageMessage: 'Queued for public web research and Gemini analysis...',
      startedAt: new Date(),
    },
    include: REPORT_INCLUDE,
  });

  await recordActivity({
    userId,
    action: 'AI research started',
    description: `Queued Phase 4 AI research for ${company.name}.`,
    entityType: 'ResearchReport',
    entityId: report.id,
    status: 'INFO',
    agentName: 'Phase 4 Research Engine',
  });

  const jobPromise = runResearchPipeline(report.id, userId, deps);
  inFlightJobs.set(report.id, jobPromise);

  if (deps.waitForCompletion) {
    const finished = await jobPromise;
    return { report: finished || report, duplicatePrevented: false };
  }

  if (env.isVercel) {
    waitUntil(jobPromise.catch(() => {}));
  }

  return { report, duplicatePrevented: false };
}

export async function startCompanyResearch(userId, companyId, options = {}, deps = {}) {
  const company = await assertOwnedRecord(prisma.company, companyId, userId, 'Company');
  return createAndRunResearchJob(
    {
      userId,
      company,
      leadId: null,
      icpProfileId: options.icpProfileId || null,
      forceRerun: Boolean(options.forceRerun),
    },
    deps
  );
}

export async function startLeadResearch(userId, leadId, options = {}, deps = {}) {
  let lead = await prisma.lead.findFirst({
    where: { id: leadId, userId },
    include: { company: true },
  });

  if (!lead) {
    await assertOwnedRecord(prisma.lead, leadId, userId, 'Lead');
  }

  let company = lead.company;
  if (!company) {
    // Auto-create a linked company profile from the lead record cleanly rather than duplicating standalone logic
    const inferredSite = inferWebsiteFromEmail(lead.email);
    const derivedName = `${lead.firstName} ${lead.lastName} Organization`.trim();
    company = await prisma.company.create({
      data: {
        userId,
        name: derivedName,
        website: inferredSite,
        researchStatus: 'PENDING',
      },
    });
    lead = await prisma.lead.update({
      where: { id: lead.id },
      data: { companyId: company.id },
      include: { company: true },
    });
  }

  return createAndRunResearchJob(
    {
      userId,
      company,
      leadId: lead.id,
      icpProfileId: options.icpProfileId || null,
      forceRerun: Boolean(options.forceRerun),
    },
    deps
  );
}

export async function rerunResearchReport(userId, reportId, deps = {}) {
  const existing = await assertOwnedRecord(prisma.researchReport, reportId, userId, 'Research Report');
  const company = await assertOwnedRecord(prisma.company, existing.companyId, userId, 'Company');

  return createAndRunResearchJob(
    {
      userId,
      company,
      leadId: existing.leadId,
      icpProfileId: existing.icpProfileId,
      forceRerun: false,
    },
    deps
  );
}

export async function getResearchJobStatus(userId, reportId) {
  const report = await prisma.researchReport.findFirst({
    where: { id: reportId, userId },
    include: REPORT_INCLUDE,
  });
  if (!report) {
    await assertOwnedRecord(prisma.researchReport, reportId, userId, 'Research Report');
  }
  return report;
}

export async function getResearchReportById(userId, reportId) {
  return getResearchJobStatus(userId, reportId);
}

export async function getLatestCompanyReport(userId, companyId) {
  await assertOwnedRecord(prisma.company, companyId, userId, 'Company');
  return prisma.researchReport.findFirst({
    where: { userId, companyId },
    include: REPORT_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getLatestLeadReport(userId, leadId) {
  const lead = await assertOwnedRecord(prisma.lead, leadId, userId, 'Lead');
  return prisma.researchReport.findFirst({
    where: {
      userId,
      OR: [
        { leadId },
        ...(lead.companyId ? [{ companyId: lead.companyId }] : []),
      ],
    },
    include: REPORT_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

export async function listResearchReports(userId, query = {}) {
  const { companyId, leadId, status = 'all', page = 1, limit = 25 } = query;
  const take = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const currentPage = Math.max(Number(page) || 1, 1);

  const where = {
    userId,
    ...(companyId ? { companyId } : {}),
    ...(leadId ? { leadId } : {}),
    ...(status !== 'all' ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.researchReport.findMany({
      where,
      include: REPORT_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip: (currentPage - 1) * take,
      take,
    }),
    prisma.researchReport.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: currentPage,
      limit: take,
      total,
      totalPages: Math.max(1, Math.ceil(total / take)),
    },
  };
}

export async function deleteResearchReport(userId, reportId) {
  const existing = await assertOwnedRecord(prisma.researchReport, reportId, userId, 'Research Report');
  if (ACTIVE_STATUSES.includes(existing.status) && inFlightJobs.has(reportId)) {
    throw new AppError(
      'Cannot delete a research report while analysis is actively running.',
      409,
      'RESEARCH_IN_PROGRESS'
    );
  }
  await prisma.researchReport.delete({ where: { id: reportId } });
}
