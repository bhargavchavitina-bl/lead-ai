import { Router } from 'express';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { runBackgroundSchedulerTick } from '../jobs/phase7Scheduler.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const router = Router();

function authorizeCronRequest(req) {
  if (env.cronSecret) {
    const authHeader = req.headers.authorization || '';
    if (authHeader === `Bearer ${env.cronSecret}`) return true;
    throw new AppError('Invalid or missing cron authorization token.', 401, 'UNAUTHORIZED');
  }

  if (env.isVercel && req.headers['x-vercel-cron']) {
    return true;
  }

  throw new AppError(
    'Cron endpoint requires CRON_SECRET authorization in this environment.',
    401,
    'UNAUTHORIZED'
  );
}

async function handleCronTick(req, res) {
  authorizeCronRequest(req);

  const staleCutoff = new Date(Date.now() - 4 * 60 * 1000);
  await prisma.orchestrationRun.updateMany({
    where: {
      status: 'RUNNING',
      startedAt: { lt: staleCutoff },
    },
    data: {
      status: 'INTERRUPTED',
      completedAt: new Date(),
      errorsJson: [{ stage: 'cron_lease', message: 'Expired stale distributed lock lease.' }],
    },
  });

  const activeLease = await prisma.orchestrationRun.findFirst({
    where: {
      status: 'RUNNING',
      startedAt: { gte: staleCutoff },
    },
    select: { id: true, startedAt: true },
  });

  if (activeLease) {
    return res.status(200).json({
      success: true,
      data: { skipped: true, reason: 'ACTIVE_RUN_IN_PROGRESS', leaseId: activeLease.id },
    });
  }

  logger.info('Executing persistent cron orchestration tick', { serverless: env.isVercel });
  const summary = await runBackgroundSchedulerTick({ triggerType: 'BACKGROUND' });
  return res.status(200).json({ success: true, data: summary });
}

router.get('/tick', handleCronTick);
router.post('/tick', handleCronTick);

export default router;
