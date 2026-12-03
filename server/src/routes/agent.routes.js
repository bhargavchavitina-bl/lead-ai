import { Router } from 'express';
import { getAgentConfig, putAgentConfig } from '../controllers/agent.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateAgentConfigSchema } from '../validators/agent.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/config', getAgentConfig);
router.put('/config', validate({ body: updateAgentConfigSchema }), putAgentConfig);

export default router;
