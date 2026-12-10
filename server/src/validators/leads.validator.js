import { z } from 'zod';

export const leadStatusEnum = z.enum([
  'NEW',
  'RESEARCHING',
  'QUALIFIED',
  'UNQUALIFIED',
  'CONTACTED',
  'INTERESTED',
  'MEETING',
  'CLOSED',
  'SUPPRESSED',
]);

export const qualificationStatusEnum = z.enum(['PENDING', 'QUALIFIED', 'UNQUALIFIED']);

export const leadPriorityEnum = z.enum(['HIGH_PRIORITY', 'MEDIUM_PRIORITY', 'LOW_PRIORITY']);

export const createLeadSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.').max(80),
  lastName: z.string().trim().min(1, 'Last name is required.').max(80),
  email: z.string().trim().email('Invalid email address.').optional().nullable().or(z.literal('')),
  phone: z.string().trim().max(40).optional().nullable(),
  jobTitle: z.string().trim().max(120).optional().nullable(),
  linkedinUrl: z.string().trim().max(300).optional().nullable(),
  leadScore: z.coerce.number().int().min(0).max(100).optional(),
  priorityLevel: leadPriorityEnum.optional(),
  qualificationStatus: qualificationStatusEnum.optional(),
  leadStatus: leadStatusEnum.optional(),
  source: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
  qualificationExplanation: z.string().trim().max(2000).optional().nullable(),
  companyId: z.string().trim().min(1).optional().nullable(),
  campaignId: z.string().trim().min(1).optional().nullable(),
});

export const updateLeadSchema = createLeadSchema.partial();

const cleanQualText = (max = 800) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/<[^>]*>/g, '').trim().slice(0, max));

const cappedQualArray = (itemSchema, max = 12) =>
  z
    .array(itemSchema)
    .default([])
    .transform((arr) => arr.slice(0, max));

export const geminiLeadQualificationSchema = z.object({
  isIcpMatch: z.boolean(),
  criteria: z.object({
    industryRelevance: z.object({ score: z.number().min(0).max(100), reason: cleanQualText(400) }),
    companySize: z.object({ score: z.number().min(0).max(100), reason: cleanQualText(400) }),
    locationRelevance: z.object({ score: z.number().min(0).max(100), reason: cleanQualText(400) }),
    businessProblemAlignment: z.object({ score: z.number().min(0).max(100), reason: cleanQualText(400) }),
  }),
  opportunities: cappedQualArray(
    z.object({
      title: cleanQualText(180),
      description: cleanQualText(500),
      alignmentReason: cleanQualText(400),
    }),
    6
  ),
  verifiedFacts: cappedQualArray(
    z.object({
      fact: cleanQualText(400),
      source: cleanQualText(250),
    }),
    12
  ),
  assumptions: cappedQualArray(cleanQualText(400), 10),
  missingInformation: cappedQualArray(cleanQualText(300), 12),
  aiExplanation: cleanQualText(1500),
  recommendedNextAction: cleanQualText(500),
});

export const optOutLeadSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});
