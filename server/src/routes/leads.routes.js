import { Router } from 'express';
import {
  getLead,
  getLeadQualifications,
  getLeads,
  postLead,
  postOptOutLead,
  postQualifyLead,
  putLead,
  removeLead,
} from '../controllers/leads.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  createLeadSchema,
  optOutLeadSchema,
  updateLeadSchema,
} from '../validators/leads.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getLeads);
router.get('/:id', getLead);
router.get('/:id/qualifications', getLeadQualifications);
router.post('/', validate({ body: createLeadSchema }), postLead);
router.post('/:id/qualify', researchAiLimiter, postQualifyLead);
router.post('/:id/opt-out', validate({ body: optOutLeadSchema }), postOptOutLead);
router.put('/:id', validate({ body: updateLeadSchema }), putLead);
router.delete('/:id', removeLead);

export default router;
