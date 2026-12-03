import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  workspaceName: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  dateFormat: z.string().trim().min(4).max(20).optional(),
  settingsJson: z.record(z.string(), z.unknown()).optional(),
});
