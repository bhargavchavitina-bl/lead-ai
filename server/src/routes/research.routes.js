import { Router } from 'express';
import {
  getJobStatus,
  getLatestForCompany,
  getLatestForLead,
  getReportById,
  getReportsHistory,
  postCompanyResearch,
  postLeadResearch,
  postRerunReport,
  removeReport,
} from '../controllers/research.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { researchAiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { startResearchBodySchema } from '../validators/research.validator.js';

const router = Router();

router.use(requireAuth);

router.post(
  '/company/:companyId',
  researchAiLimiter,
  validate({ body: startResearchBodySchema }),
  postCompanyResearch
);
router.post(
  '/lead/:leadId',
  researchAiLimiter,
  validate({ body: startResearchBodySchema }),
  postLeadResearch
);
router.get('/jobs/:reportId/status', getJobStatus);
router.get('/company/:companyId/latest', getLatestForCompany);
router.get('/lead/:leadId/latest', getLatestForLead);
router.get('/reports', getReportsHistory);
router.get('/reports/:id', getReportById);
router.post('/reports/:id/rerun', researchAiLimiter, postRerunReport);
router.delete('/reports/:id', removeReport);

export default router;
