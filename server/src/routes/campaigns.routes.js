import { Router } from 'express';
import {
  getCampaign,
  getCampaigns,
  postCampaign,
  putCampaign,
  removeCampaign,
} from '../controllers/campaigns.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCampaignSchema,
  updateCampaignSchema,
} from '../validators/campaigns.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getCampaigns);
router.get('/:id', getCampaign);
router.post('/', validate({ body: createCampaignSchema }), postCampaign);
router.put('/:id', validate({ body: updateCampaignSchema }), putCampaign);
router.delete('/:id', removeCampaign);

export default router;
