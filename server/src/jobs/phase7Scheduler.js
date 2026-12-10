import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { logger } from '../utils/logger.js';
import { recordActivity } from '../services/activity.service.js';
import {
  recoverAgentRunsOnStartup,
  triggerAgentRun,
} from '../services/agent/agentOrchestrator.service.js';
import { syncGmailReplies } from '../services/conversations.service.js';
import {
  processDueApprovedFollowUps,
  refreshDueTodayStatuses,
  scheduleFollowUpsForUnrepliedLeads,
} from '../services/followups.service.js';
import { getGmailConnectionStatus } from '../services/gmail/gmail.service.js';

const schedulerState = {
  timer: null,
  recoveryTimer: null,
  tickInProgress: false,
  lastTickAt: null,
  lastError: null,
  totalTicks: 0,
  recoveredOnStartup: 0,
  lastSummary: null,
  userRuns: new Map(),
};

/**
 * Run a single complete Phase 7 Reply Monitoring + Follow-up Orchestration cycle for one user.
 * Persists an OrchestrationRun row in PostgreSQL and never auto-sends unapproved drafts or replies.
 */
export async function orchestrateUserCycle(userId, options = {}, deps = {}) {
  const errors = [];
  let syncedCount = 0;
  let bounceCount = 0;
  const triggerType = options.triggerType || 'MANUAL';

  const runRecord = await prisma.orchestrationRun.create({
    data: {
      userId,
      triggerType,
      status: 'RUNNING',
    },
  });

  let refreshedDueToday = 0;
  let scheduledFollowUps = [];
  let dispatchedIds = [];
  let retryScheduledCount = 0;

  try {
    const gmailStatus = deps.gmailStatusOverride || (await getGmailConnectionStatus(userId));
    if (gmailStatus.connected || deps.forceSync) {
      try {
        const syncRes = await syncGmailReplies(userId, deps);
        syncedCount = syncRes.syncedCount || 0;
        bounceCount = syncRes.bounceCount || 0;
      } catch (err) {
        errors.push({
          stage: 'gmail_sync',
          message: err instanceof Error ? err.message : 'Gmail reply sync failed',
        });
      }
    }

    refreshedDueToday = await refreshDueTodayStatuses(userId);

    try {
      const scanRes = await scheduleFollowUpsForUnrepliedLeads(
        userId,
        {
          campaignId: options.campaignId || null,
          intervalDays: options.intervalDays ?? 3,
          limit: options.limit ?? 10,
          generateWithAi: options.generateWithAi ?? true,
        },
        deps
      );
      scheduledFollowUps = scanRes.scheduled || [];
    } catch (err) {
      errors.push({
        stage: 'follow_up_generation',
        message: err instanceof Error ? err.message : 'Follow-up sequence generation failed',
      });
    }

    if (gmailStatus.connected || deps.gmailDeps || deps.sendFn) {
      try {
        const dispatchRes = await processDueApprovedFollowUps(userId, deps);
        dispatchedIds = dispatchRes.sent || [];
        retryScheduledCount = (dispatchRes.retried?.length || 0) + (dispatchRes.failed?.length || 0);
        if (dispatchRes.errors?.length) {
          for (const e of dispatchRes.errors) {
            errors.push({
              stage: 'follow_up_dispatch',
              message: e.error,
              followUpId: e.id,
              nextRetryAt: e.nextRetryAt || null,
            });
          }
        }
      } catch (err) {
        errors.push({
          stage: 'follow_up_dispatch',
          message: err instanceof Error ? err.message : 'Approved follow-up dispatch failed',
        });
      }
    }

    const completedAt = new Date();
    const runStatus =
      errors.length > 0 &&
      syncedCount === 0 &&
      scheduledFollowUps.length === 0 &&
      dispatchedIds.length === 0 &&
      retryScheduledCount === 0
        ? 'FAILED'
        : 'COMPLETED';

    await prisma.orchestrationRun.update({
      where: { id: runRecord.id },
      data: {
        status: runStatus,
        syncedReplies: syncedCount,
        refreshedDue: refreshedDueToday,
        scheduledDrafts: scheduledFollowUps.length,
        dispatchedSent: dispatchedIds.length,
        retryScheduled: retryScheduledCount,
        errorCount: errors.length,
        errorsJson: errors.length > 0 ? errors : undefined,
        completedAt,
      },
    });

    const ranAt = completedAt.toISOString();
    const summary = {
      runId: runRecord.id,
      triggerType,
      status: runStatus,
      syncedCount,
      bounceCount,
      refreshedDueToday,
      scheduledCount: scheduledFollowUps.length,
      scheduledFollowUps,
      dispatchedCount: dispatchedIds.length,
      dispatchedIds,
      retryScheduledCount,
      errors,
      ranAt,
    };

    schedulerState.userRuns.set(userId, {
      runId: runRecord.id,
      triggerType,
      status: runStatus,
      ranAt,
      syncedCount,
      bounceCount,
      scheduledCount: scheduledFollowUps.length,
      dispatchedCount: dispatchedIds.length,
      retryScheduledCount,
      errorCount: errors.length,
    });

    if (syncedCount > 0 || scheduledFollowUps.length > 0 || dispatchedIds.length > 0 || errors.length > 0) {
      await recordActivity({
        userId,
        action: 'Sequence orchestrator cycle',
        description: `Monitored replies (${syncedCount} new), prepared ${scheduledFollowUps.length} follow-up(s) for approval, dispatched ${dispatchedIds.length} approved follow-up(s)${errors.length ? ` (${errors.length} issue(s))` : ''}.`,
        entityType: 'FollowUp',
        status: errors.length > 0 ? 'WARNING' : 'SUCCESS',
        agentName: 'Phase 7 Orchestrator',
        metadata: {
          runId: runRecord.id,
          triggerType,
          syncedCount,
          bounceCount,
          scheduledCount: scheduledFollowUps.length,
          dispatchedCount: dispatchedIds.length,
          retryScheduledCount,
        },
      });
    }

    return summary;
  } catch (err) {
    const fatalMsg = err instanceof Error ? err.message : 'Orchestrator cycle crashed';
    await prisma.orchestrationRun
      .update({
        where: { id: runRecord.id },
        data: {
          status: 'FAILED',
          errorCount: errors.length + 1,
          errorsJson: [...errors, { stage: 'fatal', message: fatalMsg }],
          completedAt: new Date(),
        },
      })
      .catch(() => {});
    throw err;
  }
}

export async function runBackgroundSchedulerTick(deps = {}) {
  if (schedulerState.tickInProgress) {
    return { skipped: true, reason: 'TICK_ALREADY_RUNNING' };
  }
  schedulerState.tickInProgress = true;
  const triggerType = deps.triggerType || 'BACKGROUND';
  try {
    const [connectedUsers, runningAgents] = await Promise.all([
      prisma.gmailConnection.findMany({
        where: { status: 'CONNECTED' },
        select: { userId: true },
        take: 25,
      }),
      prisma.agentConfiguration.findMany({
        where: { status: 'RUNNING' },
        select: { userId: true },
        take: 25,
      }),
    ]);

    const userIds = Array.from(
      new Set([...connectedUsers.map((u) => u.userId), ...runningAgents.map((a) => a.userId)])
    );

    const results = [];
    for (const userId of userIds) {
      const res = await orchestrateUserCycle(
        userId,
        { intervalDays: 3, limit: 5, generateWithAi: true, triggerType },
        deps
      );
      results.push({ userId, ...res });
    }

    const autonomousResults = [];
    if (env.enableAutonomousAgent && !deps.skipPhase8) {
      for (const a of runningAgents) {
        try {
          const autoRes = await triggerAgentRun(
            a.userId,
            { triggerType: 'SCHEDULER', maxTasks: 5 },
            deps
          );
          autonomousResults.push({ userId: a.userId, ...autoRes });
        } catch (autoErr) {
          logger.error('Phase 8 autonomous scheduler cycle error', {
            userId: a.userId,
            message: autoErr instanceof Error ? autoErr.message : 'Unknown error',
          });
        }
      }
    }

    schedulerState.lastTickAt = new Date().toISOString();
    schedulerState.totalTicks += 1;
    schedulerState.lastError = null;
    schedulerState.lastSummary = {
      triggerType,
      usersChecked: userIds.length,
      syncedReplies: results.reduce((s, r) => s + r.syncedCount, 0),
      scheduledDrafts: results.reduce((s, r) => s + r.scheduledCount, 0),
      dispatchedApproved: results.reduce((s, r) => s + r.dispatchedCount, 0),
      retryScheduled: results.reduce((s, r) => s + (r.retryScheduledCount || 0), 0),
      autonomousRunsTriggered: autonomousResults.filter((r) => !r.skipped).length,
    };

    return { skipped: false, ...schedulerState.lastSummary };
  } catch (err) {
    schedulerState.lastError = err instanceof Error ? err.message : 'Scheduler tick error';
    logger.error('Phase 7 background scheduler tick failed', { message: schedulerState.lastError });
    return { skipped: false, error: schedulerState.lastError };
  } finally {
    schedulerState.tickInProgress = false;
  }
}

/**
 * Recover interrupted orchestration runs (Phase 7 + Phase 8) left in RUNNING state after process crash/restart
 * and run or schedule a startup catch-up tick to process due approved follow-ups / retries.
 */
export async function recoverSchedulerOnStartup(deps = {}) {
  const now = new Date();
  const [stale, agentRecovery] = await Promise.all([
    prisma.orchestrationRun.updateMany({
      where: { status: 'RUNNING' },
      data: {
        status: 'INTERRUPTED',
        completedAt: now,
        errorCount: 1,
        errorsJson: [{ stage: 'startup_recovery', message: 'Recovered interrupted run after server restart' }],
      },
    }),
    recoverAgentRunsOnStartup(),
  ]);

  if (stale.count > 0) {
    schedulerState.recoveredOnStartup += stale.count;
    logger.warn('Recovered interrupted Phase 7 orchestration runs after server restart', {
      recoveredCount: stale.count,
    });
  }

  let recoveryTickResult = null;
  if (deps.immediate) {
    recoveryTickResult = await runBackgroundSchedulerTick({
      ...deps,
      triggerType: 'STARTUP_RECOVERY',
    });
  } else if (deps.runRecoveryTick !== false) {
    if (schedulerState.recoveryTimer) {
      clearTimeout(schedulerState.recoveryTimer);
    }
    const delayMs = Number.isFinite(deps.recoveryDelayMs) ? deps.recoveryDelayMs : 1500;
    schedulerState.recoveryTimer = setTimeout(() => {
      schedulerState.recoveryTimer = null;
      runBackgroundSchedulerTick({ ...deps, triggerType: 'STARTUP_RECOVERY' }).catch((err) => {
        logger.error('Phase 7 startup recovery tick error', {
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      });
    }, delayMs);
    schedulerState.recoveryTimer.unref();
  }

  return {
    recoveredInterrupted: stale.count,
    recoveredAgentRuns: agentRecovery.recoveredRuns,
    recoveredAgentTasks: agentRecovery.recoveredTasks,
    recoveryTickResult,
  };
}

export async function getOrchestrationStatus(userId) {
  const [recentRuns, recoveredInterruptedCount, retryPendingCount] = await Promise.all([
    prisma.orchestrationRun.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: 5,
    }),
    prisma.orchestrationRun.count({
      where: { userId, status: 'INTERRUPTED' },
    }),
    prisma.followUp.count({
      where: {
        userId,
        status: 'APPROVED',
        nextRetryAt: { not: null },
      },
    }),
  ]);

  const latestDbRun = recentRuns[0] || null;
  const formattedDbRun = latestDbRun
    ? {
        runId: latestDbRun.id,
        triggerType: latestDbRun.triggerType,
        status: latestDbRun.status,
        ranAt: (latestDbRun.completedAt || latestDbRun.startedAt).toISOString(),
        syncedCount: latestDbRun.syncedReplies,
        scheduledCount: latestDbRun.scheduledDrafts,
        dispatchedCount: latestDbRun.dispatchedSent,
        retryScheduledCount: latestDbRun.retryScheduled,
        errorCount: latestDbRun.errorCount,
      }
    : null;

  return {
    enabled: Boolean(env.enableBackgroundScheduler),
    intervalMs: env.schedulerIntervalMs,
    tickInProgress: schedulerState.tickInProgress,
    lastTickAt: schedulerState.lastTickAt || formattedDbRun?.ranAt || null,
    totalTicks: schedulerState.totalTicks,
    recoveredOnStartup: schedulerState.recoveredOnStartup,
    recoveredInterruptedCount,
    retryPendingCount,
    lastError: schedulerState.lastError,
    lastUserRun: formattedDbRun || schedulerState.userRuns.get(userId) || null,
    recentRuns: recentRuns.map((r) => ({
      id: r.id,
      triggerType: r.triggerType,
      status: r.status,
      syncedReplies: r.syncedReplies,
      scheduledDrafts: r.scheduledDrafts,
      dispatchedSent: r.dispatchedSent,
      retryScheduled: r.retryScheduled,
      errorCount: r.errorCount,
      startedAt: r.startedAt.toISOString(),
      completedAt: r.completedAt ? r.completedAt.toISOString() : null,
    })),
  };
}

export function startPhase7Scheduler() {
  if (!env.enableBackgroundScheduler || schedulerState.timer) {
    return null;
  }

  recoverSchedulerOnStartup().catch((err) => {
    logger.error('Phase 7 startup recovery failed', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  });

  schedulerState.timer = setInterval(() => {
    runBackgroundSchedulerTick({ triggerType: 'BACKGROUND' }).catch((err) => {
      logger.error('Phase 7 scheduler interval error', {
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    });
  }, env.schedulerIntervalMs);
  schedulerState.timer.unref();
  logger.info('Phase 7 background reply monitor & follow-up orchestrator started', {
    intervalMs: env.schedulerIntervalMs,
  });
  return schedulerState.timer;
}

export function stopPhase7Scheduler() {
  if (schedulerState.recoveryTimer) {
    clearTimeout(schedulerState.recoveryTimer);
    schedulerState.recoveryTimer = null;
  }
  if (schedulerState.timer) {
    clearInterval(schedulerState.timer);
    schedulerState.timer = null;
  }
}
