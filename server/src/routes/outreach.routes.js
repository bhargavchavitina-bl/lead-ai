import { Router } from 'express';
import {
  getOutreach,
  getOutreachList,
  postApproveOutreach,
  postGenerateOutreach,
  postOutreach,
  postRejectOutreach,
  postSendOutreach,
  putOutreach,
} from '../controllers/outreach.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { gmailLimiter, researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  approveOutreachSchema,
  createOutreachSchema,
  generateOutreachSchema,
  rejectOutreachSchema,
  updateOutreachSchema,
} from '../validators/outreach.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getOutreachList);
router.get('/:id', getOutreach);
router.post('/', validate({ body: createOutreachSchema }), postOutreach);
router.post(
  '/generate',
  researchAiLimiter,
  validate({ body: generateOutreachSchema }),
  postGenerateOutreach
);
router.put('/:id', validate({ body: updateOutreachSchema }), putOutreach);
router.post('/:id/approve', validate({ body: approveOutreachSchema }), postApproveOutreach);
router.post('/:id/reject', validate({ body: rejectOutreachSchema }), postRejectOutreach);
router.post('/:id/send', gmailLimiter, postSendOutreach);

export default router;
