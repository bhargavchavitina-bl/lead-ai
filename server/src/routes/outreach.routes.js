import { Router } from 'express';
import {
  getOutreach,
  getOutreachList,
  postOutreach,
  putOutreach,
} from '../controllers/outreach.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOutreachSchema,
  updateOutreachSchema,
} from '../validators/outreach.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getOutreachList);
router.get('/:id', getOutreach);
router.post('/', validate({ body: createOutreachSchema }), postOutreach);
router.put('/:id', validate({ body: updateOutreachSchema }), putOutreach);

export default router;
