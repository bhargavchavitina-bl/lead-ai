import { z } from 'zod';

const researchStatusEnum = z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']);

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name is required.').max(140),
  website: z.string().trim().max(300).optional().nullable(),
  industry: z.string().trim().max(100).optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  companySize: z.string().trim().max(60).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  businessModel: z.string().trim().max(1000).optional().nullable(),
  technologies: z.array(z.string().trim().max(80)).optional(),
  painPoints: z.array(z.string().trim().max(500)).optional(),
  automationOpportunities: z.string().trim().max(2000).optional().nullable(),
  researchStatus: researchStatusEnum.optional(),
  sources: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(200),
        url: z.string().trim().min(1).max(500),
      })
    )
    .optional()
    .nullable(),
});

export const updateCompanySchema = createCompanySchema.partial();
