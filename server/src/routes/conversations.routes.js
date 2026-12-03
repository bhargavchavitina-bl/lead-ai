import { Router } from 'express';
import {
  getConversation,
  getConversations,
  getMessages,
  patchConversation,
  postMessage,
} from '../controllers/conversations.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createMessageSchema,
  updateConversationSchema,
} from '../validators/conversations.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getConversations);
router.get('/:id', getConversation);
router.get('/:id/messages', getMessages);
router.patch('/:id', validate({ body: updateConversationSchema }), patchConversation);
router.post('/:id/messages', validate({ body: createMessageSchema }), postMessage);

export default router;
