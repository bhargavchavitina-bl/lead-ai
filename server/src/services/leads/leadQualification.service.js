import { prisma } from '../../db/prisma.js';
import { assertOwnedRecord } from '../../utils/ownership.js';
import { recordActivity } from '../activity.service.js';
import { evaluateLeadAgainstIcpWithGemini } from '../ai/gemini.service.js';
import { getOrCreateDefaultIcp } from '../research/icp.service.js';
import { evaluateLeadQualificationScore } from '../research/scoringEngine.js';

/**
 * Evaluate a Lead + its Company/Research context against the workspace ICP via Gemini,
 * score deterministically across 5 configurable criteria, classify Priority, and persist history.
 */
export async function qualifyLeadById(userId, leadId, deps = {}) {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, userId },
    include: { company: true },
  });
  if (!lead) {
    await assertOwnedRecord(prisma.lead, leadId, userId, 'Lead');
  }

  const [icpProfile, latestReport] = await Promise.all([
    getOrCreateDefaultIcp(userId),
    lead.companyId
      ? prisma.researchReport.findFirst({
          where: {
            userId,
            status: 'COMPLETED',
            OR: [{ leadId: lead.id }, { companyId: lead.companyId }],
          },
          include: { sources: true },
          orderBy: { createdAt: 'desc' },
        })
      : prisma.researchReport.findFirst({
          where: { userId, leadId: lead.id, status: 'COMPLETED' },
          include: { sources: true },
          orderBy: { createdAt: 'desc' },
        }),
  ]);

  const geminiEvaluator = deps.evaluateFn || evaluateLeadAgainstIcpWithGemini;
  const { modelUsed, assessment } = await geminiEvaluator(
    {
      lead,
      company: lead.company,
      latestReport,
      icpProfile,
    },
    deps.geminiDeps
  );

  const scored = evaluateLeadQualificationScore({
    aiResult: assessment,
    icpProfile,
    company: lead.company,
    latestReport,
  });

  const nextLeadStatus =
    ['NEW', 'RESEARCHING', 'QUALIFIED', 'UNQUALIFIED'].includes(lead.leadStatus)
      ? scored.qualificationStatus === 'QUALIFIED'
        ? 'QUALIFIED'
        : 'UNQUALIFIED'
      : lead.leadStatus;

  const [qualification, updatedLead] = await prisma.$transaction([
    prisma.leadQualification.create({
      data: {
        userId,
        leadId: lead.id,
        companyId: lead.companyId || null,
        icpProfileId: icpProfile.id,
        overallScore: scored.overallScore,
        priorityLevel: scored.priorityLevel,
        qualificationStatus: scored.qualificationStatus,
        isIcpMatch: Boolean(assessment.isIcpMatch && scored.overallScore >= 60),
        scoringBreakdown: {
          ...scored.scoringBreakdown,
          recommendedNextAction: assessment.recommendedNextAction,
          icpProfileName: icpProfile.name,
        },
        scoreExplanation: scored.scoreExplanation,
        aiExplanation: assessment.aiExplanation,
        opportunities: assessment.opportunities,
        verifiedFacts: assessment.verifiedFacts,
        assumptions: assessment.assumptions,
        missingInformation: assessment.missingInformation,
        confidenceLevel: scored.confidenceLevel,
        confidenceScore: scored.confidenceScore,
        modelUsed,
      },
      include: {
        icpProfile: { select: { id: true, name: true } },
      },
    }),
    prisma.lead.update({
      where: { id: lead.id },
      data: {
        leadScore: scored.overallScore,
        priorityLevel: scored.priorityLevel,
        qualificationStatus: scored.qualificationStatus,
        leadStatus: nextLeadStatus,
        qualificationExplanation: `${scored.priorityLabel} (${scored.overallScore}/100): ${assessment.aiExplanation}`,
        lastQualifiedAt: new Date(),
        lastActivityAt: new Date(),
      },
      include: { company: true, campaign: true },
    }),
  ]);

  await recordActivity({
    userId,
    action: 'Lead AI qualified',
    description: `Qualified ${updatedLead.firstName} ${updatedLead.lastName} — ${scored.overallScore}/100 (${scored.priorityLabel}).`,
    entityType: 'Lead',
    entityId: updatedLead.id,
    status: scored.overallScore >= 60 ? 'SUCCESS' : 'INFO',
    agentName: 'ICP Qualification Engine',
    metadata: {
      qualificationId: qualification.id,
      priorityLevel: scored.priorityLevel,
      confidenceLevel: scored.confidenceLevel,
      modelUsed,
    },
  });

  return {
    qualification,
    lead: updatedLead,
  };
}

export async function listLeadQualifications(userId, leadId) {
  await assertOwnedRecord(prisma.lead, leadId, userId, 'Lead');

  const items = await prisma.leadQualification.findMany({
    where: { userId, leadId },
    include: {
      icpProfile: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  return { items };
}
