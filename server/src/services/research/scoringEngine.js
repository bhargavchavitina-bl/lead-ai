import { DEFAULT_ICP_CRITERIA_WEIGHTS, DEFAULT_QUALIFICATION_WEIGHTS } from './icpDefaults.js';

const CRITERION_LABELS = {
  industryRelevance: 'Industry Relevance',
  companySize: 'Company Size',
  businessModel: 'Business Model',
  operationalComplexity: 'Operational Complexity',
  automationPotential: 'Automation Potential',
  technologyReadiness: 'Technology Readiness',
  potentialRoi: 'Potential ROI',
  serviceAlignment: 'Alignment With Our Services',
};

function clampScore(val) {
  return Math.min(100, Math.max(0, Math.round(Number(val) || 0)));
}

export function classifyIcpFit(score, icpProfile) {
  const highMin = icpProfile?.minHighFitScore ?? 80;
  const modMin = icpProfile?.minModerateFitScore ?? 60;
  const lowMin = icpProfile?.minLowFitScore ?? 40;

  if (score >= highMin) return { enumValue: 'HIGH_FIT', label: 'High fit' };
  if (score >= modMin) return { enumValue: 'MODERATE_FIT', label: 'Moderate fit' };
  if (score >= lowMin) return { enumValue: 'LOW_FIT', label: 'Low fit' };
  return { enumValue: 'POOR_FIT', label: 'Poor fit' };
}

/**
 * Combine user-configured ICP weights + Gemini evidence assessments into explainable
 * ICP fit evaluation and separate Lead Score vs. Confidence metrics.
 */
export function evaluateIcpAndLeadScore({ analysis, evidence, icpProfile }) {
  const rawWeights = {
    ...DEFAULT_ICP_CRITERIA_WEIGHTS,
    ...(icpProfile?.criteriaWeights || {}),
  };
  const weightSum = Object.values(rawWeights).reduce((acc, w) => acc + Math.max(0, Number(w) || 0), 0) || 100;

  const assessments = analysis.icpCriterionAssessments;
  const criteriaBreakdown = [];
  let weightedIcpTotal = 0;

  for (const [key, label] of Object.entries(CRITERION_LABELS)) {
    const weight = Math.max(0, Number(rawWeights[key]) || 0);
    const item = assessments[key] || { score: 50, reason: 'No assessment available.' };
    const score = clampScore(item.score);
    const normalizedWeightPct = Math.round((weight / weightSum) * 100);
    const weightedPoints = Number(((score * weight) / weightSum).toFixed(1));
    weightedIcpTotal += (score * weight) / weightSum;

    criteriaBreakdown.push({
      key,
      label,
      weight,
      weightPercent: normalizedWeightPct,
      score,
      weightedContribution: weightedPoints,
      reason: item.reason,
    });
  }

  const overallIcpScore = clampScore(weightedIcpTotal);
  const icpClass = classifyIcpFit(overallIcpScore, icpProfile);

  const icpEvaluation = {
    profileId: icpProfile?.id || null,
    profileName: icpProfile?.name || 'Default B2B Automation ICP',
    overallScore: overallIcpScore,
    classification: icpClass.enumValue,
    classificationLabel: icpClass.label,
    criteriaBreakdown,
    qualificationReasons: analysis.icpSignals.qualificationReasons,
    disqualificationReasons: analysis.icpSignals.disqualificationReasons,
    missingInformation: analysis.unknownInformation,
    recommendedNextAction: analysis.suggestedNextAction,
  };

  // Objective Research Confidence (explicitly distinct from ICP Fit / Lead Score)
  let confidenceScore = evidence.evidenceQualityScore;
  const verifiedFactsCount = (analysis.verifiedFacts || []).length;
  const unknownCount = (analysis.unknownInformation || []).length;

  if (evidence.totalPublicSources === 0) {
    confidenceScore = Math.min(confidenceScore, 28);
  } else {
    if (verifiedFactsCount >= 3) confidenceScore += 10;
    if (unknownCount >= 5) confidenceScore -= 10;
  }
  confidenceScore = clampScore(confidenceScore);

  const confidenceLevel =
    confidenceScore >= 75 ? 'HIGH' : confidenceScore >= 45 ? 'MEDIUM' : 'LOW';

  // Explainable Lead Score Breakdown (0-100) using configurable research dimensions
  const dimensions = [
    {
      key: 'icpFit',
      label: 'ICP Fit',
      weightPercent: 30,
      score: overallIcpScore,
      reason: `Weighted alignment (${overallIcpScore}/100, ${icpClass.label}) across configured ICP criteria.`,
    },
    {
      key: 'industryRelevance',
      label: 'Industry Relevance',
      weightPercent: 15,
      score: clampScore(assessments.industryRelevance?.score),
      reason: assessments.industryRelevance?.reason || 'Evaluated against target industries.',
    },
    {
      key: 'automationOpportunity',
      label: 'Automation Opportunity',
      weightPercent: 20,
      score: clampScore(assessments.automationPotential?.score),
      reason: assessments.automationPotential?.reason || 'Evaluated workflow automation scope.',
    },
    {
      key: 'businessNeedIndicators',
      label: 'Business Need Indicators',
      weightPercent: 15,
      score: clampScore(analysis.leadScoreDimensions?.businessNeedIndicators?.score),
      reason:
        analysis.leadScoreDimensions?.businessNeedIndicators?.reason ||
        'Derived from operational pain-point hypotheses.',
    },
    {
      key: 'companyGrowthIndicators',
      label: 'Company Growth Indicators',
      weightPercent: 10,
      score: clampScore(analysis.leadScoreDimensions?.companyGrowthIndicators?.score),
      reason:
        analysis.leadScoreDimensions?.companyGrowthIndicators?.reason ||
        'Evaluated public growth signals.',
    },
    {
      key: 'researchEvidenceQuality',
      label: 'Research Evidence Quality',
      weightPercent: 10,
      score: clampScore(evidence.evidenceQualityScore),
      reason: `Based on ${evidence.officialCount} official webpage source(s) and ${evidence.searchCount} external search source(s).`,
    },
  ];

  const rawLeadScore = dimensions.reduce(
    (sum, d) => sum + (d.score * d.weightPercent) / 100,
    0
  );
  const overallLeadScore = clampScore(rawLeadScore);

  const calculationExplanation =
    `Lead Score (${overallLeadScore}/100) is the weighted sum of ICP Fit (30%), Automation Opportunity (20%), Industry Relevance (15%), Business Need Indicators (15%), Company Growth Indicators (10%), and Research Evidence Quality (10%). Confidence is tracked separately at ${confidenceScore}/100 (${confidenceLevel}) based on live verifiable public sources (${evidence.totalPublicSources}) and unresolved data gaps (${unknownCount}).`;

  const leadScoreBreakdown = {
    overallScore: overallLeadScore,
    dimensionsBreakdown: dimensions,
    positiveSignals: analysis.icpSignals.positiveBuyingSignals,
    negativeSignals: analysis.icpSignals.negativeSignalsOrRisks,
    missingInformation: analysis.unknownInformation,
    confidenceLevel,
    confidenceScore,
    calculationExplanation,
  };

  return {
    overallIcpScore,
    icpClassification: icpClass.enumValue,
    overallLeadScore,
    confidenceLevel,
    confidenceScore,
    icpEvaluation,
    leadScoreBreakdown,
  };
}

const QUALIFICATION_CRITERION_LABELS = {
  industryRelevance: 'Industry Relevance',
  companySize: 'Company Size',
  locationRelevance: 'Location Relevance',
  businessProblemAlignment: 'Business Problem Alignment',
  evidenceCompleteness: 'Evidence & Information Completeness',
};

/**
 * Deterministic Phase 5 Priority Classification:
 * - High Priority: 80-100
 * - Medium Priority: 60-79
 * - Low Priority: 0-59
 */
export function classifyLeadPriority(score) {
  const safe = clampScore(score);
  if (safe >= 80) return { enumValue: 'HIGH_PRIORITY', label: 'High Priority' };
  if (safe >= 60) return { enumValue: 'MEDIUM_PRIORITY', label: 'Medium Priority' };
  return { enumValue: 'LOW_PRIORITY', label: 'Low Priority' };
}

function isKnownField(val) {
  if (!val) return false;
  const s = String(val).trim().toLowerCase();
  return Boolean(s && s !== 'unknown' && s !== 'n/a' && s !== 'not specified' && s !== 'not stated');
}

/**
 * Compute deterministic Evidence & Information Completeness score (0-100)
 * strictly from stored facts and public sources so missing details always penalize completeness.
 */
export function computeEvidenceCompletenessScore({
  company,
  latestReport,
  verifiedFacts = [],
  missingInformation = [],
}) {
  let score = 0;
  if (isKnownField(company?.name)) score += 10;
  if (isKnownField(company?.website)) score += 12;
  if (isKnownField(company?.industry)) score += 12;
  if (isKnownField(company?.location) || isKnownField(company?.country)) score += 12;
  if (isKnownField(company?.companySize)) score += 12;
  if (isKnownField(company?.description) && String(company.description).length >= 30) score += 12;

  const sourceCount =
    (Array.isArray(latestReport?.sources) ? latestReport.sources.length : 0) +
    (Array.isArray(company?.sources) ? company.sources.length : 0);

  if (sourceCount >= 2) score += 18;
  else if (sourceCount === 1) score += 10;

  if (verifiedFacts.length >= 3) score += 12;
  else if (verifiedFacts.length >= 1) score += 6;

  // Penalize missing info items deterministically (up to -20)
  const gapPenalty = Math.min(20, (Array.isArray(missingInformation) ? missingInformation.length : 0) * 3);
  score = clampScore(score - gapPenalty);

  const reason = `Verified ${sourceCount} source record(s), ${verifiedFacts.length} cited fact(s), with ${missingInformation.length} identified information gap(s).`;
  return { score, reason, sourceCount };
}

/**
 * Evaluate a Lead against configurable Phase 5 ICP scoring criteria (0-100)
 * and return transparent weighted breakdown + priority tier.
 */
export function evaluateLeadQualificationScore({
  aiResult,
  icpProfile,
  company,
  latestReport,
}) {
  const weights = {
    ...DEFAULT_QUALIFICATION_WEIGHTS,
    ...(icpProfile?.qualificationWeights || {}),
  };
  const totalWeight =
    Object.values(weights).reduce((acc, w) => acc + Math.max(0, Number(w) || 0), 0) || 100;

  const evidenceInfo = computeEvidenceCompletenessScore({
    company,
    latestReport,
    verifiedFacts: aiResult.verifiedFacts,
    missingInformation: aiResult.missingInformation,
  });

  const rawAssessments = {
    industryRelevance: aiResult.criteria.industryRelevance,
    companySize: aiResult.criteria.companySize,
    locationRelevance: aiResult.criteria.locationRelevance,
    businessProblemAlignment: aiResult.criteria.businessProblemAlignment,
    evidenceCompleteness: { score: evidenceInfo.score, reason: evidenceInfo.reason },
  };

  let weightedTotal = 0;
  const criteriaBreakdown = [];

  for (const [key, label] of Object.entries(QUALIFICATION_CRITERION_LABELS)) {
    const weight = Math.max(0, Number(weights[key]) || 0);
    const weightPercent = Math.round((weight / totalWeight) * 100);
    const score = clampScore(rawAssessments[key]?.score ?? 0);
    const weightedPoints = Number(((score * weight) / totalWeight).toFixed(1));
    weightedTotal += (score * weight) / totalWeight;

    criteriaBreakdown.push({
      key,
      label,
      weight,
      weightPercent,
      score,
      weightedPoints,
      reason: rawAssessments[key]?.reason || 'Evaluated against configured ICP.',
    });
  }

  const overallScore = clampScore(weightedTotal);
  const priority = classifyLeadPriority(overallScore);
  const qualificationStatus = overallScore >= 60 ? 'QUALIFIED' : 'UNQUALIFIED';

  const confidenceScore = evidenceInfo.score;
  const confidenceLevel =
    confidenceScore >= 75 ? 'HIGH' : confidenceScore >= 45 ? 'MEDIUM' : 'LOW';

  const scoreExplanation =
    `Overall Qualification Score (${overallScore}/100 — ${priority.label}) calculated across ` +
    criteriaBreakdown
      .map((c) => `${c.label}: ${c.score}/100 (${c.weightPercent}% weight = ${c.weightedPoints} pts)`)
      .join('; ') +
    `.`;

  return {
    overallScore,
    priorityLevel: priority.enumValue,
    priorityLabel: priority.label,
    qualificationStatus,
    confidenceScore,
    confidenceLevel,
    scoringBreakdown: {
      overallScore,
      priorityLevel: priority.enumValue,
      priorityLabel: priority.label,
      criteriaBreakdown,
    },
    scoreExplanation,
  };
}
