import { z } from 'zod';

const cleanText = (max = 2000) =>
  z
    .string()
    .trim()
    .transform((val) => val.replace(/<[^>]*>/g, '').trim().slice(0, max));

const cappedArray = (itemSchema, max = 10) =>
  z
    .array(itemSchema)
    .default([])
    .transform((arr) => arr.slice(0, max));

export const geminiAnalysisResponseSchema = z.object({
  companyOverview: z.object({
    description: cleanText(2000),
    industry: cleanText(200),
    productsAndServices: cappedArray(cleanText(300), 15),
    businessModel: cleanText(600),
    targetMarket: cleanText(600),
    companySize: cleanText(200),
    locations: cappedArray(cleanText(200), 10),
    growthIndicators: cappedArray(cleanText(400), 10),
    digitalPresence: cappedArray(cleanText(300), 10),
    recentDevelopments: cappedArray(cleanText(400), 10),
    technologies: cappedArray(cleanText(120), 20),
  }),
  verifiedFacts: cappedArray(
    z.object({
      fact: cleanText(500),
      sourceTitle: cleanText(250),
      sourceUrl: cleanText(500),
    }),
    20
  ),
  unknownInformation: cappedArray(cleanText(300), 20),
  painPointHypotheses: cappedArray(
    z.object({
      category: cleanText(120),
      hypothesis: cleanText(500),
      whyItMayExist: cleanText(600),
      relatedEvidence: cleanText(400),
    }),
    10
  ),
  automationOpportunities: cappedArray(
    z.object({
      category: cleanText(120),
      title: cleanText(250),
      description: cleanText(600),
      expectedImpact: cleanText(300),
      fitReason: cleanText(400),
    }),
    10
  ),
  decisionMakerRoles: cappedArray(cleanText(120), 10),
  icpCriterionAssessments: z.object({
    industryRelevance: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    companySize: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    businessModel: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    operationalComplexity: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    automationPotential: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    technologyReadiness: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    potentialRoi: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    serviceAlignment: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
  }),
  icpSignals: z.object({
    qualificationReasons: cappedArray(cleanText(400), 10),
    disqualificationReasons: cappedArray(cleanText(400), 10),
    positiveBuyingSignals: cappedArray(cleanText(400), 10),
    negativeSignalsOrRisks: cappedArray(cleanText(400), 10),
  }),
  leadScoreDimensions: z.object({
    businessNeedIndicators: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
    companyGrowthIndicators: z.object({ score: z.number().min(0).max(100), reason: cleanText(400) }),
  }),
  recommendedOutreachAngle: cleanText(800),
  suggestedNextAction: cleanText(500),
});

export const updateIcpProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  targetIndustries: z.array(z.string().trim().min(1).max(100)).max(25).optional(),
  targetCompanySizes: z.array(z.string().trim().min(1).max(100)).max(15).optional(),
  targetGeographies: z.array(z.string().trim().min(1).max(100)).max(25).optional(),
  businessModels: z.array(z.string().trim().min(1).max(100)).max(15).optional(),
  businessRequirements: z.string().trim().max(1500).optional(),
  customerPainPoints: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  servicesOffered: z.string().trim().min(5).max(1000).optional(),
  criteriaWeights: z
    .object({
      industryRelevance: z.number().int().min(0).max(100),
      companySize: z.number().int().min(0).max(100),
      businessModel: z.number().int().min(0).max(100),
      operationalComplexity: z.number().int().min(0).max(100),
      automationPotential: z.number().int().min(0).max(100),
      technologyReadiness: z.number().int().min(0).max(100),
      potentialRoi: z.number().int().min(0).max(100),
      serviceAlignment: z.number().int().min(0).max(100),
    })
    .refine(
      (weights) => Object.values(weights).reduce((acc, v) => acc + v, 0) > 0,
      'At least one ICP criterion weight must be greater than 0.'
    )
    .optional(),
  qualificationWeights: z
    .object({
      industryRelevance: z.number().int().min(0).max(100),
      companySize: z.number().int().min(0).max(100),
      locationRelevance: z.number().int().min(0).max(100),
      businessProblemAlignment: z.number().int().min(0).max(100),
      evidenceCompleteness: z.number().int().min(0).max(100),
    })
    .refine(
      (weights) => Object.values(weights).reduce((acc, v) => acc + v, 0) > 0,
      'At least one lead qualification weight must be greater than 0.'
    )
    .optional(),
  disqualifiers: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  minHighFitScore: z.number().int().min(50).max(100).optional(),
  minModerateFitScore: z.number().int().min(25).max(95).optional(),
  minLowFitScore: z.number().int().min(0).max(90).optional(),
});

export const startResearchBodySchema = z
  .object({
    forceRerun: z.boolean().optional().default(false),
    icpProfileId: z.string().trim().min(1).optional(),
  })
  .optional()
  .default({});
