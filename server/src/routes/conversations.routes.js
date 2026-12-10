import { Router } from 'express';
import {
  getConversation,
  getConversations,
  getMessages,
  patchConversation,
  postClassifyConversation,
  postDraftReplyFromConversation,
  postIngestReply,
  postMessage,
  postRescheduleOofFollowUp,
  postSyncGmailReplies,
} from '../controllers/conversations.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { gmailLimiter, researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  createMessageSchema,
  draftReplyFromConversationSchema,
  ingestReplySchema,
  rescheduleOooFollowUpSchema,
  updateConversationSchema,
} from '../validators/conversations.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getConversations);
router.post('/sync-gmail', gmailLimiter, postSyncGmailReplies);
router.post(
  '/ingest',
  researchAiLimiter,
  validate({ body: ingestReplySchema }),
  postIngestReply
);
router.get('/:id', getConversation);
router.get('/:id/messages', getMessages);
router.patch('/:id', validate({ body: updateConversationSchema }), patchConversation);
router.post('/:id/messages', validate({ body: createMessageSchema }), postMessage);
router.post('/:id/classify', researchAiLimiter, postClassifyConversation);
router.post(
  '/:id/draft-reply',
  validate({ body: draftReplyFromConversationSchema }),
  postDraftReplyFromConversation
);
router.post(
  '/:id/reschedule-followup',
  validate({ body: rescheduleOooFollowUpSchema }),
  postRescheduleOofFollowUp
);

export default router;
