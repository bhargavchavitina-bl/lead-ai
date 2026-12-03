import { Router } from 'express';
import {
  getFollowUps,
  postFollowUp,
  putFollowUp,
  removeFollowUp,
} from '../controllers/followups.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createFollowUpSchema,
  updateFollowUpSchema,
} from '../validators/followups.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getFollowUps);
router.post('/', validate({ body: createFollowUpSchema }), postFollowUp);
router.put('/:id', validate({ body: updateFollowUpSchema }), putFollowUp);
router.delete('/:id', removeFollowUp);

export default router;
