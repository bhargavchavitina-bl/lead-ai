import { Router } from 'express';
import {
  getAgentConfig,
  getAgentMonitor,
  getAgentRun,
  getAgentRuns,
  getAgentTasks,
  getAgentUsage,
  postAgentLifecycle,
  postAgentRun,
  postCancelAgentRun,
  postRetryAgentTask,
  putAgentConfig,
} from '../controllers/agent.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  agentLifecycleSchema,
  triggerAgentRunSchema,
  updateAgentConfigSchema,
} from '../validators/agent.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/config', getAgentConfig);
router.put('/config', validate({ body: updateAgentConfigSchema }), putAgentConfig);
router.post('/lifecycle', validate({ body: agentLifecycleSchema }), postAgentLifecycle);
router.get('/monitor', getAgentMonitor);
router.get('/usage', getAgentUsage);
router.get('/runs', getAgentRuns);
router.post('/runs', researchAiLimiter, validate({ body: triggerAgentRunSchema }), postAgentRun);
router.get('/runs/:runId', getAgentRun);
router.post('/runs/:runId/cancel', postCancelAgentRun);
router.get('/tasks', getAgentTasks);
router.post('/tasks/:taskId/retry', researchAiLimiter, postRetryAgentTask);

export default router;
