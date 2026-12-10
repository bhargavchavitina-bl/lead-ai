import { Router } from 'express';
import {
  getCampaign,
  getCampaigns,
  postAttachCampaignLeads,
  postCampaign,
  postGenerateCampaignEmails,
  putCampaign,
  removeCampaign,
} from '../controllers/campaigns.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  attachCampaignLeadsSchema,
  createCampaignSchema,
  generateCampaignEmailsSchema,
  updateCampaignSchema,
} from '../validators/campaigns.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getCampaigns);
router.get('/:id', getCampaign);
router.post('/', validate({ body: createCampaignSchema }), postCampaign);
router.put('/:id', validate({ body: updateCampaignSchema }), putCampaign);
router.post(
  '/:id/leads',
  validate({ body: attachCampaignLeadsSchema }),
  postAttachCampaignLeads
);
router.post(
  '/:id/generate-emails',
  researchAiLimiter,
  validate({ body: generateCampaignEmailsSchema }),
  postGenerateCampaignEmails
);
router.delete('/:id', removeCampaign);

export default router;
