import { Router } from 'express';
import { getIcpProfile, putIcpProfile } from '../controllers/icp.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateIcpProfileSchema } from '../validators/research.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getIcpProfile);
router.put('/', validate({ body: updateIcpProfileSchema }), putIcpProfile);

export default router;
