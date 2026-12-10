import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { assertOwnedRecord } from '../../utils/ownership.js';
import { recordActivity } from '../activity.service.js';
import { getOrCreateAgentConfig } from '../agent.service.js';
import { attachLeadsToCampaign } from '../campaigns.service.js';
import { syncGmailReplies } from '../conversations.service.js';
import { saveProspectToWorkspace, startDiscoveryJob } from '../discovery/discovery.service.js';
import {
  processDueApprovedFollowUps,
  scheduleFollowUpsForUnrepliedLeads,
} from '../followups.service.js';
import { getGmailConnectionStatus } from '../gmail/gmail.service.js';
import { qualifyLeadById } from '../leads/leadQualification.service.js';
import { generateOutreachDraft, sendOutreachById } from '../outreach.service.js';
import { startCompanyResearch } from '../research/research.service.js';
import {
  evaluateAgentCycleGate,
  evaluateTaskPermission,
} from './policyEngine.js';
import {
  getOrCreateDailyUsage,
  getUsageDateKey,
  getUsageSummary,
  incrementDailyUsage,
} from './usageBudget.service.js';

function sanitizeErrorMessage(err) {
  const msg = err instanceof Error ? err.message : String(err || 'Task execution failed');
  return msg.slice(0, 500);
}

async function prepareIdempotentTask(userId, runId, spec) {
  const existing = await prisma.agentTask.findUnique({
    where: {
      userId_idempotencyKey: {
        userId,
        idempotencyKey: spec.idempotencyKey,
      },
    },
  });

  if (existing) {
    if (['COMPLETED', 'AWAITING_APPROVAL', 'RUNNING', 'PENDING'].includes(existing.status)) {
      return { reused: true, task: existing };
    }
    if (existing.status === 'RETRY_SCHEDULED') {
      const now = new Date();
      if ((existing.nextRetryAt && existing.nextRetryAt > now) || existing.attemptCount >= existing.maxAttempts) {
        return { reused: true, task: existing };
      }
      const resumed = await prisma.agentTask.update({
        where: { id: existing.id },
        data: {
          runId,
          status: 'PENDING',
          errorCode: null,
          errorMessage: null,
        },
      });
      return { reused: false, task: resumed };
    }
    // FAILED, SKIPPED, or CANCELLED automatic tasks stay terminal until manual retry
    return { reused: true, task: existing };
  }

  const created = await prisma.agentTask.create({
    data: {
      userId,
      runId,
      campaignId: spec.campaignId || null,
      taskType: spec.taskType,
      status: 'PENDING',
      priority: spec.priority ?? 50,
      idempotencyKey: spec.idempotencyKey,
      targetEntityType: spec.targetEntityType || null,
      targetEntityId: spec.targetEntityId || null,
      inputJson: spec.inputJson || undefined,
      requiresApproval: Boolean(spec.requiresApproval),
      approvalGranted: Boolean(spec.approvalGranted),
      maxAttempts: spec.maxAttempts ?? 3,
      decisionReason: spec.decisionReason || null,
    },
  });

  return { reused: false, task: created };
}

async function recordFailureOnAgent(userId, agentConfig) {
  const nextErrors = (agentConfig.consecutiveErrors || 0) + 1;
  const shouldTrip = nextErrors >= (agentConfig.pauseOnErrorStreak || 5);

  const updated = await prisma.agentConfiguration.update({
    where: { userId },
    data: {
      consecutiveErrors: nextErrors,
      ...(shouldTrip ? { status: 'PAUSED' } : {}),
    },
  });

  if (shouldTrip) {
    await recordActivity({
      userId,
      action: 'Agent circuit breaker paused execution',
      description: `Automatically paused "${updated.agentName}" after ${nextErrors} consecutive errors.`,
      entityType: 'AgentConfiguration',
      entityId: updated.id,
      status: 'ERROR',
      agentName: updated.agentName,
      metadata: { consecutiveErrors: nextErrors, pauseOnErrorStreak: updated.pauseOnErrorStreak },
    });
  }

  return { updated, circuitBreakerTripped: shouldTrip };
}

async function resetErrorStreak(userId, agentConfig) {
  if ((agentConfig.consecutiveErrors || 0) > 0) {
    return prisma.agentConfiguration.update({
      where: { userId },
      data: { consecutiveErrors: 0 },
    });
  }
  return agentConfig;
}

async function executeSingleTask(userId, task, context, deps = {}) {
  const { agentConfig, timezone, usageDate, gmailStatus, dryRun } = context;

  // Refresh latest usage before permission check
  const freshUsage = await getOrCreateDailyUsage(userId, timezone, usageDate);

  let lead = null;
  let outreachEmail = null;
  let followUp = null;

  if (task.targetEntityType === 'Lead' && task.targetEntityId) {
    lead = await prisma.lead.findFirst({
      where: { id: task.targetEntityId, userId },
      include: { company: true },
    });
  } else if (task.targetEntityType === 'OutreachEmail' && task.targetEntityId) {
    outreachEmail = await prisma.outreachEmail.findFirst({
      where: { id: task.targetEntityId, userId },
      include: { lead: true },
    });
    lead = outreachEmail?.lead || null;
  } else if (task.targetEntityType === 'FollowUp' && task.targetEntityId) {
    followUp = await prisma.followUp.findFirst({
      where: { id: task.targetEntityId, userId },
      include: { lead: true },
    });
    lead = followUp?.lead || null;
  }

  const permission = evaluateTaskPermission({
    taskType: task.taskType,
    agentConfig,
    triggerType: context.triggerType,
    lead,
    outreachEmail,
    followUp,
    gmailStatus,
    usageToday: freshUsage,
    dryRun,
  });

  if (!permission.allowed) {
    const skipped = await prisma.agentTask.update({
      where: { id: task.id },
      data: {
        status: permission.outcomeStatus || 'SKIPPED',
        decisionReason: permission.reason,
        errorCode: permission.code,
        completedAt: new Date(),
      },
    });
    return { status: skipped.status, task: skipped, aiCalls: 0, tokens: 0 };
  }

  await prisma.agentTask.update({
    where: { id: task.id },
    data: {
      status: 'RUNNING',
      startedAt: new Date(),
      errorCode: null,
      errorMessage: null,
    },
  });

  try {
    let outputJson = {};
    let nextStatus = 'COMPLETED';
    let decisionReason = permission.reason;
    const deltas = { actionsExecuted: 1 };

    if (task.taskType === 'SYNC_REPLIES') {
      const syncFn = deps.syncRepliesFn || syncGmailReplies;
      const syncRes = await syncFn(userId, deps.conversationDeps || deps);
      deltas.aiCallsUsed = syncRes.syncedCount || 0;
      deltas.estimatedTokens = (syncRes.syncedCount || 0) * 650;
      outputJson = {
        syncedCount: syncRes.syncedCount || 0,
        bounceCount: syncRes.bounceCount || 0,
      };
      decisionReason = `Synced ${outputJson.syncedCount} new inbound reply(s) from Gmail.`;
    } else if (task.taskType === 'DISCOVER_PROSPECTS') {
      const criteria = task.inputJson || {};
      const discoverFn = deps.discoverFn || startDiscoveryJob;
      const jobRes = await discoverFn(
        userId,
        {
          industry: criteria.industry || agentConfig.targetIndustry || 'B2B SaaS',
          location: criteria.location ?? agentConfig.targetCountry ?? null,
          companySize: criteria.companySize ?? agentConfig.companySize ?? null,
          keywords: criteria.keywords || agentConfig.servicesOffered || '',
          targetUrls: criteria.targetUrls || [],
          maxResults: Math.min(Number(criteria.maxResults) || 3, 5),
        },
        { ...(deps.discoveryDeps || deps), awaitCompletion: true }
      );
      const job = jobRes.job;
      const prospects = job?.prospects || [];
      const savedLeadIds = [];
      const maxToSave = Math.max(0, (agentConfig.dailyLeadLimit || 30) - freshUsage.leadsDiscovered);

      for (const p of prospects) {
        if (savedLeadIds.length >= maxToSave) break;
        if (
          p.status === 'DISCOVERED' &&
          !p.workspaceDuplicate?.exists &&
          (p.qualificationScore || 0) >= (agentConfig.minimumLeadScore ?? 75)
        ) {
          const saved = await saveProspectToWorkspace(userId, p.id, {
            campaignId: task.campaignId || undefined,
          });
          if (saved?.lead?.id) savedLeadIds.push(saved.lead.id);
        }
      }

      deltas.aiCallsUsed = 1 + prospects.length;
      deltas.estimatedTokens = (1 + prospects.length) * 1100;
      deltas.leadsDiscovered = savedLeadIds.length;
      outputJson = {
        jobId: job?.id || null,
        totalCandidatesFound: prospects.length,
        savedLeadsCount: savedLeadIds.length,
        savedLeadIds,
      };
      decisionReason = `Verified ${prospects.length} candidate(s); saved ${savedLeadIds.length} new qualified prospect(s) (>= ${agentConfig.minimumLeadScore ?? 75}).`;
    } else if (task.taskType === 'RESEARCH_COMPANY') {
      const researchFn = deps.researchFn || startCompanyResearch;
      const res = await researchFn(
        userId,
        task.targetEntityId,
        {},
        { ...(deps.researchDeps || deps), waitForCompletion: true }
      );
      deltas.researchJobsRun = 1;
      deltas.aiCallsUsed = 1;
      deltas.estimatedTokens = 1600;
      outputJson = {
        reportId: res.report?.id,
        status: res.report?.status,
        overallLeadScore: res.report?.overallLeadScore ?? null,
        duplicatePrevented: Boolean(res.duplicatePrevented),
      };
      decisionReason = `Completed company intelligence research (${res.report?.status || 'DONE'}).`;
    } else if (task.taskType === 'QUALIFY_LEAD') {
      const qualifyFn = deps.qualifyFn || qualifyLeadById;
      const res = await qualifyFn(userId, task.targetEntityId, deps.qualificationDeps || deps);
      deltas.leadsQualified = 1;
      deltas.aiCallsUsed = 1;
      deltas.estimatedTokens = 1200;
      outputJson = {
        qualificationId: res.qualification?.id,
        overallScore: res.qualification?.overallScore,
        priorityLevel: res.qualification?.priorityLevel,
        qualificationStatus: res.qualification?.qualificationStatus,
      };
      decisionReason = `Qualified lead at ${outputJson.overallScore}/100 (${outputJson.priorityLevel}).`;
    } else if (task.taskType === 'ATTACH_TO_CAMPAIGN') {
      const attachRes = await attachLeadsToCampaign(userId, task.campaignId, [task.targetEntityId]);
      outputJson = {
        attachedCount: attachRes.attachedCount,
        skippedOptOutCount: attachRes.skippedOptOutCount,
      };
      decisionReason = `Attached qualified lead to campaign (${attachRes.attachedCount} added).`;
    } else if (task.taskType === 'GENERATE_OUTREACH') {
      const draftFn = deps.generateOutreachFn || generateOutreachDraft;
      const draft = await draftFn(
        userId,
        {
          leadId: task.targetEntityId,
          campaignId: task.campaignId || null,
          emailType: 'INITIAL',
          tone: task.inputJson?.tone || undefined,
        },
        deps.outreachDeps || deps
      );
      deltas.outreachGenerated = 1;
      deltas.aiCallsUsed = 1;
      deltas.estimatedTokens = 950;
      nextStatus = 'AWAITING_APPROVAL';
      outputJson = {
        outreachEmailId: draft.id,
        subject: draft.subject,
        status: draft.status,
      };
      decisionReason =
        'Personalized draft queued in Outreach Approval Queue; explicit operator approval required before sending.';
    } else if (task.taskType === 'SCHEDULE_FOLLOWUP') {
      const fuFn = deps.scheduleFollowUpsFn || scheduleFollowUpsForUnrepliedLeads;
      const res = await fuFn(
        userId,
        {
          campaignId: task.campaignId || null,
          intervalDays: task.inputJson?.intervalDays ?? 3,
          limit: 5,
          generateWithAi: true,
        },
        deps.followUpDeps || deps
      );
      const count = res.scheduled?.length || 0;
      deltas.aiCallsUsed = count;
      deltas.estimatedTokens = count * 850;
      deltas.outreachGenerated = count;
      nextStatus = count > 0 ? 'AWAITING_APPROVAL' : 'COMPLETED';
      outputJson = {
        scheduledCount: count,
        followUpIds: (res.scheduled || []).map((f) => f.id),
      };
      decisionReason =
        count > 0
          ? `Prepared ${count} follow-up draft(s) awaiting explicit human approval.`
          : 'No un-replied leads required new follow-up drafts.';
    } else if (task.taskType === 'SEND_APPROVED_OUTREACH') {
      const sendFn = deps.sendOutreachFn || sendOutreachById;
      const sent = await sendFn(userId, task.targetEntityId, deps.outreachDeps || deps);
      deltas.emailsSent = 1;
      outputJson = {
        outreachEmailId: sent.id,
        gmailMessageId: sent.gmailMessageId || null,
        sentAt: sent.sentAt,
      };
      decisionReason = 'Dispatched operator-approved outreach email via connected Gmail account.';
    } else if (task.taskType === 'SEND_APPROVED_FOLLOWUP') {
      const processFn = deps.processDueFollowUpsFn || processDueApprovedFollowUps;
      const res = await processFn(userId, deps.followUpDeps || deps);
      deltas.emailsSent = res.sent?.length || 0;
      outputJson = res;
      decisionReason = `Processed due approved follow-ups (${res.sent?.length || 0} sent, ${res.retried?.length || 0} retry scheduled).`;
    }

    await incrementDailyUsage(userId, deltas, timezone, usageDate);
    await resetErrorStreak(userId, agentConfig);

    const updatedTask = await prisma.agentTask.update({
      where: { id: task.id },
      data: {
        status: nextStatus,
        outputJson,
        decisionReason,
        requiresApproval: nextStatus === 'AWAITING_APPROVAL',
        attemptCount: { increment: 1 },
        completedAt: new Date(),
      },
    });

    await recordActivity({
      userId,
      action: `Agent task ${nextStatus === 'AWAITING_APPROVAL' ? 'awaiting approval' : 'completed'}`,
      description: `[${task.taskType}] ${decisionReason}`,
      entityType: task.targetEntityType || 'AgentTask',
      entityId: task.targetEntityId || updatedTask.id,
      status: nextStatus === 'AWAITING_APPROVAL' ? 'INFO' : 'SUCCESS',
      agentName: agentConfig.agentName,
      metadata: { runId: task.runId, taskId: task.id, taskType: task.taskType },
    });

    return {
      status: updatedTask.status,
      task: updatedTask,
      aiCalls: deltas.aiCallsUsed || 0,
      tokens: deltas.estimatedTokens || 0,
    };
  } catch (err) {
    const errMessage = sanitizeErrorMessage(err);
    const errCode = err instanceof AppError ? err.code : 'TASK_EXECUTION_ERROR';
    const nextAttempt = (task.attemptCount || 0) + 1;
    const maxAttempts = task.maxAttempts || agentConfig.maxRetryAttempts || 3;
    const exhausted = nextAttempt >= maxAttempts;
    const baseDelayMs = Number.isFinite(deps.retryBaseDelayMs) ? deps.retryBaseDelayMs : 120_000;
    const nextRetryAt = exhausted ? null : new Date(Date.now() + baseDelayMs * 2 ** (nextAttempt - 1));

    const failedTask = await prisma.agentTask.update({
      where: { id: task.id },
      data: {
        status: exhausted ? 'FAILED' : 'RETRY_SCHEDULED',
        attemptCount: nextAttempt,
        nextRetryAt,
        errorCode: errCode,
        errorMessage: errMessage,
        decisionReason: exhausted
          ? `Failed after ${nextAttempt}/${maxAttempts} attempt(s): ${errMessage}`
          : `Scheduled automatic retry (${nextAttempt}/${maxAttempts}) after error: ${errMessage}`,
        completedAt: exhausted ? new Date() : null,
      },
    });

    await incrementDailyUsage(userId, { actionsExecuted: 1 }, timezone, usageDate);
    const { circuitBreakerTripped } = await recordFailureOnAgent(userId, agentConfig);

    logger.error('Phase 8 agent task failed', {
      userId,
      runId: task.runId,
      taskId: task.id,
      taskType: task.taskType,
      errorCode: errCode,
      attemptNumber: nextAttempt,
      maxAttempts,
      circuitBreakerTripped,
    });

    await recordActivity({
      userId,
      action: exhausted ? 'Agent task failed' : 'Agent task retry scheduled',
      description: `[${task.taskType}] ${errMessage}`,
      entityType: task.targetEntityType || 'AgentTask',
      entityId: task.targetEntityId || task.id,
      status: 'ERROR',
      agentName: agentConfig.agentName,
      metadata: {
        runId: task.runId,
        taskId: task.id,
        errorCode: errCode,
        nextRetryAt: nextRetryAt?.toISOString() || null,
      },
    });

    return {
      status: failedTask.status,
      task: failedTask,
      circuitBreakerTripped,
      aiCalls: 0,
      tokens: 0,
    };
  }
}

/**
 * Trigger a bounded Phase 8 autonomous agent orchestration run for one user (optionally scoped to a campaign).
 * Enforces policy gates, daily budgets, duplicate prevention, approval gates, and failure recovery.
 */
export async function triggerAgentRun(userId, options = {}, deps = {}) {
  const {
    campaignId = null,
    triggerType = 'MANUAL',
    maxTasks = 10,
    includeDiscovery = false,
    dryRun = false,
    discoveryCriteria = null,
  } = options;

  const [user, agentConfig, gmailStatus] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, timezone: true } }),
    getOrCreateAgentConfig(userId),
    deps.gmailStatusOverride || getGmailConnectionStatus(userId),
  ]);

  const timezone = user?.timezone || 'UTC';
  const usageDate = getUsageDateKey(timezone);
  const usageToday = await getOrCreateDailyUsage(userId, timezone, usageDate);

  const gate = evaluateAgentCycleGate({
    agentConfig,
    triggerType,
    usageToday,
    timezone,
  });

  if (!gate.allowed) {
    if (triggerType === 'SCHEDULER' || triggerType === 'STARTUP_RECOVERY') {
      return { skipped: true, code: gate.code, reason: gate.reason };
    }
    throw new AppError(gate.reason, 409, gate.code);
  }

  const activeRun = await prisma.agentRun.findFirst({
    where: { userId, status: 'RUNNING' },
    select: { id: true, startedAt: true },
  });
  if (activeRun) {
    if (triggerType === 'SCHEDULER' || triggerType === 'STARTUP_RECOVERY') {
      return { skipped: true, code: 'RUN_ALREADY_IN_PROGRESS', runId: activeRun.id };
    }
    throw new AppError(
      'An autonomous agent run is already in progress for this workspace.',
      409,
      'RUN_ALREADY_IN_PROGRESS'
    );
  }

  let targetCampaign = null;
  if (campaignId) {
    targetCampaign = await assertOwnedRecord(prisma.campaign, campaignId, userId, 'Campaign');
  } else if (agentConfig.autoCampaignAssign) {
    targetCampaign = await prisma.campaign.findFirst({
      where: { userId, status: { in: ['ACTIVE', 'READY'] } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  const goalSummary = targetCampaign
    ? `Autonomous campaign cycle for "${targetCampaign.name}"`
    : agentConfig.goal;

  const run = await prisma.agentRun.create({
    data: {
      userId,
      campaignId: targetCampaign?.id || null,
      agentConfigId: agentConfig.id,
      triggerType,
      status: 'RUNNING',
      dryRun: Boolean(dryRun),
      goalSummary,
      stageMessage: 'Planning policy-compliant tasks...',
      progressPct: 10,
    },
  });

  const plannedTasks = [];
  let totalAiCalls = 0;
  let totalTokens = 0;
  let completedTasks = 0;
  let failedTasks = 0;
  let skippedTasks = 0;
  let awaitingApprovalTasks = 0;
  let circuitBreakerTripped = false;

  const enqueue = async (spec) => {
    if (plannedTasks.length >= maxTasks) return null;
    const { reused, task } = await prepareIdempotentTask(userId, run.id, {
      ...spec,
      maxAttempts: agentConfig.maxRetryAttempts || 3,
    });
    if (!reused) {
      plannedTasks.push(task);
    }
    return { reused, task };
  };

  try {
    // 1. Reply sync + approved delivery if Gmail connected
    if (gmailStatus?.connected && !dryRun) {
      await enqueue({
        taskType: 'SYNC_REPLIES',
        priority: 95,
        idempotencyKey: `sync_replies:${run.id}`,
        targetEntityType: 'GmailConnection',
        targetEntityId: userId,
        decisionReason: 'Poll connected Gmail threads for inbound replies.',
      });

      const dueOutreach = await prisma.outreachEmail.findMany({
        where: {
          userId,
          status: 'APPROVED',
          approvedAt: { not: null },
          followUpId: null,
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }],
          ...(targetCampaign ? { campaignId: targetCampaign.id } : {}),
        },
        select: { id: true },
        take: 3,
      });
      for (const oe of dueOutreach) {
        await enqueue({
          taskType: 'SEND_APPROVED_OUTREACH',
          campaignId: targetCampaign?.id || null,
          priority: 90,
          idempotencyKey: `send_outreach:${oe.id}`,
          targetEntityType: 'OutreachEmail',
          targetEntityId: oe.id,
          requiresApproval: true,
          approvalGranted: true,
        });
      }

      const dueFollowUpCount = await prisma.followUp.count({
        where: {
          userId,
          status: 'APPROVED',
          approvedAt: { not: null },
          scheduledAt: { lte: new Date() },
        },
      });
      if (dueFollowUpCount > 0) {
        await enqueue({
          taskType: 'SEND_APPROVED_FOLLOWUP',
          campaignId: targetCampaign?.id || null,
          priority: 88,
          idempotencyKey: `send_followup_sweep:${run.id}`,
          targetEntityType: 'FollowUp',
          targetEntityId: userId,
          requiresApproval: true,
          approvalGranted: true,
        });
      }
    }

    // 2. Research pending companies
    const pendingCompanies = await prisma.company.findMany({
      where: {
        userId,
        researchStatus: 'PENDING',
      },
      select: { id: true, name: true },
      orderBy: { createdAt: 'asc' },
      take: 3,
    });
    for (const company of pendingCompanies) {
      await enqueue({
        taskType: 'RESEARCH_COMPANY',
        priority: 75,
        idempotencyKey: `research:${company.id}`,
        targetEntityType: 'Company',
        targetEntityId: company.id,
        decisionReason: `Research unanalyzed company "${company.name}".`,
      });
    }

    // 3. Qualify un-qualified leads
    const pendingLeads = await prisma.lead.findMany({
      where: {
        userId,
        optedOut: false,
        leadStatus: { in: ['NEW', 'RESEARCHING'] },
        qualificationStatus: 'PENDING',
      },
      select: { id: true, firstName: true, lastName: true },
      orderBy: { createdAt: 'asc' },
      take: 4,
    });
    for (const lead of pendingLeads) {
      await enqueue({
        taskType: 'QUALIFY_LEAD',
        priority: 70,
        idempotencyKey: `qualify:${lead.id}`,
        targetEntityType: 'Lead',
        targetEntityId: lead.id,
        decisionReason: `Evaluate ${lead.firstName} ${lead.lastName} against workspace ICP.`,
      });
    }

    // 4. Optional autonomous prospect discovery when requested or queue needs fresh leads
    if (
      includeDiscovery &&
      usageToday.leadsDiscovered < (agentConfig.dailyLeadLimit || 30)
    ) {
      await enqueue({
        taskType: 'DISCOVER_PROSPECTS',
        campaignId: targetCampaign?.id || null,
        priority: 65,
        idempotencyKey: `discover:${usageDate}:${targetCampaign?.id || 'workspace'}:${run.id}`,
        targetEntityType: 'DiscoveryJob',
        targetEntityId: targetCampaign?.id || userId,
        inputJson: {
          industry: discoveryCriteria?.industry || targetCampaign?.targetIndustry || agentConfig.targetIndustry,
          location: discoveryCriteria?.location ?? targetCampaign?.targetCountry ?? agentConfig.targetCountry,
          companySize: discoveryCriteria?.companySize ?? targetCampaign?.companySize ?? agentConfig.companySize,
          keywords: discoveryCriteria?.keywords || agentConfig.servicesOffered,
          targetUrls: discoveryCriteria?.targetUrls || [],
          maxResults: discoveryCriteria?.maxResults || 3,
        },
      });
    }

    await prisma.agentRun.update({
      where: { id: run.id },
      data: {
        totalTasks: plannedTasks.length,
        stageMessage:
          plannedTasks.length > 0
            ? `Executing ${plannedTasks.length} discovery, research & qualification task(s)...`
            : 'Checking campaign attachment and outreach drafting...',
        progressPct: 25,
      },
    });

    let currentConfig = agentConfig;
    const executeWave = async (tasksBatch, pctEnd = 65) => {
      for (let i = 0; i < tasksBatch.length; i++) {
        const task = tasksBatch[i];
        if (circuitBreakerTripped) {
          await prisma.agentTask.update({
            where: { id: task.id },
            data: {
              status: 'CANCELLED',
              decisionReason: 'Cancelled because circuit breaker paused agent after consecutive errors.',
            },
          });
          skippedTasks += 1;
          continue;
        }

        const result = await executeSingleTask(
          userId,
          task,
          {
            agentConfig: currentConfig,
            triggerType,
            timezone,
            usageDate,
            gmailStatus,
            dryRun,
          },
          deps
        );

        totalAiCalls += result.aiCalls || 0;
        totalTokens += result.tokens || 0;

        if (result.status === 'COMPLETED') completedTasks += 1;
        else if (result.status === 'AWAITING_APPROVAL') awaitingApprovalTasks += 1;
        else if (result.status === 'SKIPPED') skippedTasks += 1;
        else if (result.status === 'FAILED' || result.status === 'RETRY_SCHEDULED') failedTasks += 1;

        if (result.circuitBreakerTripped) {
          circuitBreakerTripped = true;
        }

        currentConfig = await getOrCreateAgentConfig(userId);
        const pct = Math.min(
          pctEnd,
          25 + Math.round(((i + 1) / Math.max(1, tasksBatch.length)) * (pctEnd - 25))
        );
        await prisma.agentRun.update({
          where: { id: run.id },
          data: {
            progressPct: pct,
            completedTasks,
            failedTasks,
            skippedTasks,
            awaitingApprovalTasks,
            aiCallsUsed: totalAiCalls,
            estimatedTokensUsed: totalTokens,
          },
        });
      }
    };

    // Wave 1: Sync replies, approved dispatch, research, qualification & discovery
    await executeWave([...plannedTasks], 60);

    // Wave 2: Post-qualification campaign assignment, approval-gated drafting & follow-up scan
    const wave2Tasks = [];
    const enqueueWave2 = async (spec) => {
      if (plannedTasks.length >= maxTasks) return null;
      const { reused, task } = await prepareIdempotentTask(userId, run.id, {
        ...spec,
        maxAttempts: currentConfig.maxRetryAttempts || 3,
      });
      if (!reused) {
        plannedTasks.push(task);
        wave2Tasks.push(task);
      }
      return { reused, task };
    };

    if (!circuitBreakerTripped) {
      const minScore = targetCampaign?.minimumLeadScore ?? currentConfig.minimumLeadScore ?? 75;
      if (targetCampaign) {
        const attachCandidates = await prisma.lead.findMany({
          where: {
            userId,
            optedOut: false,
            leadStatus: { notIn: ['SUPPRESSED', 'UNQUALIFIED', 'CLOSED'] },
            qualificationStatus: 'QUALIFIED',
            leadScore: { gte: minScore },
            campaignId: null,
          },
          select: { id: true },
          take: 5,
        });
        for (const l of attachCandidates) {
          await enqueueWave2({
            taskType: 'ATTACH_TO_CAMPAIGN',
            campaignId: targetCampaign.id,
            priority: 60,
            idempotencyKey: `attach:${targetCampaign.id}:${l.id}`,
            targetEntityType: 'Lead',
            targetEntityId: l.id,
          });
        }
        // Execute campaign attachments immediately before selecting draftCandidates so new leads are linked!
        if (wave2Tasks.length > 0 && !dryRun) {
          await executeWave(wave2Tasks.splice(0, wave2Tasks.length), 72);
        }
      }

      const draftCandidates = await prisma.lead.findMany({
        where: {
          userId,
          optedOut: false,
          email: { not: null },
          leadStatus: { notIn: ['SUPPRESSED', 'UNQUALIFIED', 'CLOSED'] },
          leadScore: { gte: minScore },
          ...(targetCampaign ? { campaignId: targetCampaign.id } : {}),
          outreachEmails: { none: targetCampaign ? { campaignId: targetCampaign.id } : {} },
        },
        select: { id: true },
        take: 3,
      });
      for (const l of draftCandidates) {
        await enqueueWave2({
          taskType: 'GENERATE_OUTREACH',
          campaignId: targetCampaign?.id || null,
          priority: 55,
          idempotencyKey: `outreach:initial:${targetCampaign?.id || 'direct'}:${l.id}`,
          targetEntityType: 'Lead',
          targetEntityId: l.id,
          requiresApproval: true,
          inputJson: { tone: targetCampaign?.emailTone || undefined },
        });
      }

      // 6. Schedule follow-ups for unreplied leads (human-approval gated)
      await enqueueWave2({
        taskType: 'SCHEDULE_FOLLOWUP',
        campaignId: targetCampaign?.id || null,
        priority: 45,
        idempotencyKey: `followup_scan:${usageDate}:${targetCampaign?.id || 'workspace'}`,
        targetEntityType: 'FollowUp',
        targetEntityId: userId,
        requiresApproval: true,
        inputJson: { intervalDays: targetCampaign?.followUpDelayDays ?? 3 },
      });

      await prisma.agentRun.update({
        where: { id: run.id },
        data: { totalTasks: plannedTasks.length },
      });

      if (wave2Tasks.length > 0) {
        await executeWave(wave2Tasks, 95);
      }
    }

    const usageSummary = await getUsageSummary(userId, currentConfig, timezone);
    const finalStatus = circuitBreakerTripped
      ? 'PAUSED'
      : failedTasks > 0 && completedTasks === 0 && awaitingApprovalTasks === 0
        ? 'FAILED'
        : awaitingApprovalTasks > 0
          ? 'AWAITING_APPROVAL'
          : 'COMPLETED';

    const finalizedRun = await prisma.agentRun.update({
      where: { id: run.id },
      data: {
        status: finalStatus,
        progressPct: 100,
        stageMessage:
          finalStatus === 'AWAITING_APPROVAL'
            ? `Run paused for human review (${awaitingApprovalTasks} draft/action awaiting approval).`
            : finalStatus === 'PAUSED'
              ? 'Paused by error circuit breaker.'
              : `Completed ${completedTasks} task(s), ${skippedTasks} skipped, ${failedTasks} issue(s).`,
        completedTasks,
        failedTasks,
        skippedTasks,
        awaitingApprovalTasks,
        aiCallsUsed: totalAiCalls,
        estimatedTokensUsed: totalTokens,
        budgetSnapshotJson: usageSummary.remaining,
        completedAt: new Date(),
      },
      include: {
        tasks: { orderBy: { createdAt: 'asc' } },
        campaign: { select: { id: true, name: true } },
      },
    });

    await prisma.agentConfiguration.update({
      where: { userId },
      data: { lastRunAt: new Date() },
    });

    return { skipped: false, run: finalizedRun, usageSummary };
  } catch (err) {
    const errMessage = sanitizeErrorMessage(err);
    await prisma.agentRun.update({
      where: { id: run.id },
      data: {
        status: 'FAILED',
        errorSummary: errMessage,
        stageMessage: `Run failed: ${errMessage}`,
        completedAt: new Date(),
      },
    });
    throw err;
  }
}

export async function listAgentRuns(userId, query = {}) {
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const items = await prisma.agentRun.findMany({
    where: { userId },
    include: {
      campaign: { select: { id: true, name: true } },
      _count: { select: { tasks: true } },
    },
    orderBy: { startedAt: 'desc' },
    take: limit,
  });
  return { items };
}

export async function getAgentRunById(userId, runId) {
  const run = await prisma.agentRun.findFirst({
    where: { id: runId, userId },
    include: {
      campaign: { select: { id: true, name: true } },
      tasks: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!run) {
    await assertOwnedRecord(prisma.agentRun, runId, userId, 'Agent run');
  }
  return run;
}

export async function cancelAgentRunById(userId, runId) {
  const existing = await assertOwnedRecord(prisma.agentRun, runId, userId, 'Agent run');
  if (!['QUEUED', 'RUNNING'].includes(existing.status)) {
    throw new AppError(
      `Only queued or running runs can be cancelled (current: ${existing.status}).`,
      409,
      'INVALID_RUN_STATUS'
    );
  }
  const [updated] = await prisma.$transaction([
    prisma.agentRun.update({
      where: { id: existing.id },
      data: {
        status: 'CANCELLED',
        stageMessage: 'Cancelled by operator.',
        completedAt: new Date(),
      },
    }),
    prisma.agentTask.updateMany({
      where: { runId: existing.id, status: { in: ['PENDING', 'RUNNING'] } },
      data: { status: 'CANCELLED', decisionReason: 'Parent run cancelled by operator.' },
    }),
  ]);
  return updated;
}

export async function listAgentTasks(userId, query = {}) {
  const { status = 'all', limit = 30 } = query;
  const take = Math.min(100, Math.max(1, Number(limit) || 30));
  const items = await prisma.agentTask.findMany({
    where: {
      userId,
      ...(status !== 'all' ? { status } : {}),
    },
    include: {
      campaign: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take,
  });
  return { items };
}

export async function retryAgentTaskById(userId, taskId, deps = {}) {
  const task = await assertOwnedRecord(prisma.agentTask, taskId, userId, 'Agent task');
  if (!['FAILED', 'RETRY_SCHEDULED', 'SKIPPED'].includes(task.status)) {
    throw new AppError(
      `Only failed, retry-scheduled, or skipped tasks can be retried (current: ${task.status}).`,
      409,
      'INVALID_TASK_STATUS'
    );
  }

  const [user, agentConfig, gmailStatus] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    getOrCreateAgentConfig(userId),
    deps.gmailStatusOverride || getGmailConnectionStatus(userId),
  ]);
  const timezone = user?.timezone || 'UTC';
  const usageDate = getUsageDateKey(timezone);

  const resetTask = await prisma.agentTask.update({
    where: { id: task.id },
    data: {
      status: 'PENDING',
      nextRetryAt: null,
      errorCode: null,
      errorMessage: null,
      maxAttempts: Math.max(task.maxAttempts || 3, (task.attemptCount || 0) + 1),
    },
  });

  const outcome = await executeSingleTask(
    userId,
    resetTask,
    {
      agentConfig,
      triggerType: 'MANUAL',
      timezone,
      usageDate,
      gmailStatus,
      dryRun: false,
    },
    deps
  );

  return outcome;
}

export async function recoverAgentRunsOnStartup() {
  const now = new Date();
  const [staleRuns, staleTasks] = await prisma.$transaction([
    prisma.agentRun.updateMany({
      where: { status: 'RUNNING' },
      data: {
        status: 'INTERRUPTED',
        stageMessage: 'Interrupted by server restart; pending tasks queued for safe recovery.',
        completedAt: now,
      },
    }),
    prisma.agentTask.updateMany({
      where: { status: 'RUNNING' },
      data: {
        status: 'RETRY_SCHEDULED',
        nextRetryAt: now,
        decisionReason: 'Recovered after server restart; ready for idempotent retry.',
      },
    }),
  ]);

  if (staleRuns.count > 0 || staleTasks.count > 0) {
    logger.warn('Recovered interrupted Phase 8 agent runs/tasks after server restart', {
      recoveredRuns: staleRuns.count,
      recoveredTasks: staleTasks.count,
    });
  }

  return {
    recoveredRuns: staleRuns.count,
    recoveredTasks: staleTasks.count,
  };
}

export async function getAgentMonitorSnapshot(userId) {
  const [user, agentConfig, activeRun, recentRuns, recentTasks, awaitingCount, retryableCount] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
      getOrCreateAgentConfig(userId),
      prisma.agentRun.findFirst({
        where: { userId, status: 'RUNNING' },
        include: { tasks: { orderBy: { createdAt: 'desc' }, take: 10 } },
        orderBy: { startedAt: 'desc' },
      }),
      prisma.agentRun.findMany({
        where: { userId },
        include: { campaign: { select: { id: true, name: true } } },
        orderBy: { startedAt: 'desc' },
        take: 6,
      }),
      prisma.agentTask.findMany({
        where: { userId },
        include: { campaign: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.agentTask.count({ where: { userId, status: 'AWAITING_APPROVAL' } }),
      prisma.agentTask.count({
        where: { userId, status: { in: ['RETRY_SCHEDULED', 'FAILED'] } },
      }),
    ]);

  const usageSummary = await getUsageSummary(userId, agentConfig, user?.timezone || 'UTC');

  return {
    config: agentConfig,
    usageSummary,
    activeRun,
    latestRun: activeRun || recentRuns[0] || null,
    recentRuns,
    recentTasks,
    pendingApprovalTasksCount: awaitingCount,
    retryableTasksCount: retryableCount,
    autonomousSchedulerEnabled: Boolean(env.enableBackgroundScheduler && env.enableAutonomousAgent),
  };
}
