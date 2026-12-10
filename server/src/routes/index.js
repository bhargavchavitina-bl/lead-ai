import { Router } from 'express';
import activityRoutes from './activity.routes.js';
import agentRoutes from './agent.routes.js';
import authRoutes from './auth.routes.js';
import campaignsRoutes from './campaigns.routes.js';
import companiesRoutes from './companies.routes.js';
import conversationsRoutes from './conversations.routes.js';
import cronRoutes from './cron.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import discoveryRoutes from './discovery.routes.js';
import followupsRoutes from './followups.routes.js';
import gmailRoutes from './gmail.routes.js';
import healthRoutes from './health.routes.js';
import icpRoutes from './icp.routes.js';
import leadsRoutes from './leads.routes.js';
import outreachRoutes from './outreach.routes.js';
import researchRoutes from './research.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/companies', companiesRoutes);
router.use('/leads', leadsRoutes);
router.use('/campaigns', campaignsRoutes);
router.use('/outreach', outreachRoutes);
router.use('/follow-ups', followupsRoutes);
router.use('/conversations', conversationsRoutes);
router.use('/activity', activityRoutes);
router.use('/agent', agentRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/research', researchRoutes);
router.use('/icp', icpRoutes);
router.use('/discovery', discoveryRoutes);
router.use('/gmail', gmailRoutes);
router.use('/cron', cronRoutes);

export default router;
