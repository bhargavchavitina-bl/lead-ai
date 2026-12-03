import { Router } from 'express';
import {
  getDiscoveryJob,
  getDiscoveryJobs,
  patchDismissProspect,
  postDiscoveryJob,
  postSaveProspect,
  removeDiscoveryJob,
} from '../controllers/discovery.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  saveDiscoveredProspectSchema,
  startDiscoveryJobSchema,
} from '../validators/discovery.validator.js';

const router = Router();

router.use(requireAuth);

router.post('/jobs', researchAiLimiter, validate({ body: startDiscoveryJobSchema }), postDiscoveryJob);
router.get('/jobs', getDiscoveryJobs);
router.get('/jobs/:id', getDiscoveryJob);
router.delete('/jobs/:id', removeDiscoveryJob);
router.post(
  '/prospects/:id/save',
  validate({ body: saveDiscoveredProspectSchema }),
  postSaveProspect
);
router.patch('/prospects/:id/dismiss', patchDismissProspect);

export default router;
