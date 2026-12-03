import { z } from 'zod';
import { sanitizeExternalText } from '../services/research/providers/websiteFetcher.js';

const cleanText = (maxLen) =>
  z.preprocess(
    (val) => sanitizeExternalText(typeof val === 'string' ? val : String(val ?? '')).slice(0, maxLen),
    z.string().min(1).max(maxLen)
  );

const cleanOptionalText = (maxLen) =>
  z.preprocess(
    (val) => sanitizeExternalText(typeof val === 'string' ? val : String(val ?? '')).slice(0, maxLen),
    z.string().max(maxLen)
  );

const cappedArray = (itemSchema, max) =>
  z.array(itemSchema).transform((arr) => arr.slice(0, max));

export const startDiscoveryJobSchema = z.object({
  industry: z.string().trim().min(2, 'Target industry or niche is required.').max(120),
  location: z.string().trim().max(120).optional().nullable(),
  companySize: z.string().trim().max(80).optional().nullable(),
  keywords: z.string().trim().max(300).optional().nullable(),
  targetUrls: z
    .union([
      z.array(z.string().trim().max(300)),
      z.string().trim().max(3000),
    ])
    .optional(),
  maxResults: z.coerce.number().int().min(1).max(10).default(5),
});

export const saveDiscoveredProspectSchema = z.object({
  contactName: z.string().trim().max(120).optional().nullable(),
  contactRole: z.string().trim().max(120).optional().nullable(),
  contactEmail: z
    .string()
    .trim()
    .email('Invalid email address.')
    .optional()
    .nullable()
    .or(z.literal('')),
  campaignId: z.string().trim().min(1).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  leadStatus: z.enum(['NEW', 'QUALIFIED']).optional(),
});

export const geminiCandidateDomainsSchema = z.object({
  candidates: cappedArray(
    z.object({
      companyName: cleanText(140),
      website: cleanText(300),
      rationale: cleanOptionalText(280).optional(),
    }),
    12
  ),
});

export const geminiQualificationResponseSchema = z.object({
  companyProfile: z.object({
    industry: cleanText(120),
    location: cleanOptionalText(140),
    country: cleanOptionalText(100),
    companySize: cleanOptionalText(80),
  }),
  verifiedSummary: cleanText(1600),
  verifiedFacts: cappedArray(
    z.object({
      fact: cleanText(420),
      sourceTitle: cleanText(220),
      sourceUrl: cleanText(500),
    }),
    12
  ),
  unknownInformation: cappedArray(cleanText(260), 12),
  qualificationScore: z.coerce.number().int().min(0).max(100),
  industryRelevanceScore: z.coerce.number().int().min(0).max(100),
  industryRelevanceReason: cleanText(500),
  companyFitScore: z.coerce.number().int().min(0).max(100),
  companyFitReason: cleanText(500),
  potentialBusinessNeeds: cappedArray(
    z.object({
      category: cleanText(100),
      need: cleanText(350),
      evidence: cleanText(350),
    }),
    6
  ),
  qualificationReason: cleanText(1200),
  recommendedNextAction: cleanText(500),
});
