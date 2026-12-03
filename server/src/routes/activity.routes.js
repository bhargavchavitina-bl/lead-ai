import { Router } from 'express';
import { getActivity } from '../controllers/activity.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', getActivity);

export default router;
