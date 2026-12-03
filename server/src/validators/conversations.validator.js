import { z } from 'zod';

export const updateConversationSchema = z.object({
  unread: z.boolean().optional(),
  status: z.enum(['OPEN', 'ARCHIVED']).optional(),
});

export const createMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message body cannot be empty.').max(10000),
  subject: z.string().trim().max(300).optional(),
});
