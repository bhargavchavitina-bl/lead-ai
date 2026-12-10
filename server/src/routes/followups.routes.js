import { Router } from 'express';
import {
  getFollowUpExecutions,
  getFollowUps,
  getOrchestrateStatus,
  postApproveFollowUp,
  postFollowUp,
  postOrchestrateFollowUps,
  postProcessDueFollowUps,
  postScheduleUnreplied,
  postSendFollowUp,
  putFollowUp,
  removeFollowUp,
} from '../controllers/followups.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { gmailLimiter, researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  approveFollowUpSchema,
  createFollowUpSchema,
  scheduleUnrepliedFollowUpsSchema,
  updateFollowUpSchema,
} from '../validators/followups.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getFollowUps);
router.get('/executions', getFollowUpExecutions);
router.get('/orchestration-status', getOrchestrateStatus);
router.post(
  '/orchestrate',
  researchAiLimiter,
  validate({ body: scheduleUnrepliedFollowUpsSchema.optional() }),
  postOrchestrateFollowUps
);
router.post('/', validate({ body: createFollowUpSchema }), postFollowUp);
router.post(
  '/schedule-unreplied',
  researchAiLimiter,
  validate({ body: scheduleUnrepliedFollowUpsSchema }),
  postScheduleUnreplied
);
router.post('/process-due', gmailLimiter, postProcessDueFollowUps);
router.post('/:id/approve', validate({ body: approveFollowUpSchema }), postApproveFollowUp);
router.post('/:id/send', gmailLimiter, postSendFollowUp);
router.put('/:id', validate({ body: updateFollowUpSchema }), putFollowUp);
router.delete('/:id', removeFollowUp);

export default router;
