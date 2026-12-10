const ACTIVE_LEAD_EXCLUSIONS = new Set(['SUPPRESSED', 'UNQUALIFIED', 'CLOSED']);

export function parseTimeMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function isWithinWorkingHours(workingHours, timezone = 'UTC', now = new Date()) {
  if (!workingHours || typeof workingHours !== 'object') return true;
  const startMin = parseTimeMinutes(workingHours.start);
  const endMin = parseTimeMinutes(workingHours.end);
  if (startMin === null || endMin === null || startMin === endMin) return true;

  let currentHhMm = '12:00';
  try {
    currentHhMm = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
  } catch {
    currentHhMm = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
  }

  const currentMin = parseTimeMinutes(currentHhMm);
  if (currentMin === null) return true;

  if (startMin < endMin) {
    return currentMin >= startMin && currentMin <= endMin;
  }
  // Overnight window (e.g. 22:00 - 06:00)
  return currentMin >= startMin || currentMin <= endMin;
}

export function normalizeAutonomyMode(rawMode, fallback = 'APPROVAL_REQUIRED') {
  const s = String(rawMode || '').trim().toLowerCase();
  if (!s) return fallback;
  if (s === 'disabled') return 'DISABLED';
  if (s === 'manual_only' || s === 'manual only') return 'MANUAL_ONLY';
  if (s === 'classify & draft only' || s === 'draft_only') return 'DRAFT_ONLY';
  if (s === 'require human approval' || s === 'approval_required') return 'APPROVAL_REQUIRED';
  if (s.startsWith('autonomous')) return 'AUTONOMOUS';
  return fallback;
}

export function evaluateAgentCycleGate({
  agentConfig,
  triggerType = 'MANUAL',
  usageToday,
  timezone = 'UTC',
  now = new Date(),
  respectWorkingHours = triggerType === 'SCHEDULER',
}) {
  if (!agentConfig) {
    return { allowed: false, code: 'AGENT_NOT_CONFIGURED', reason: 'Agent configuration not initialized.' };
  }

  if (agentConfig.status === 'STOPPED') {
    return {
      allowed: false,
      code: 'AGENT_STOPPED',
      reason: 'Agent kill switch is active (Stopped). Start or resume the agent before running tasks.',
    };
  }

  if (triggerType === 'SCHEDULER' && agentConfig.status !== 'RUNNING') {
    return {
      allowed: false,
      code: `AGENT_${agentConfig.status}`,
      reason: `Background autonomy skipped because agent status is ${agentConfig.status}.`,
    };
  }

  if ((agentConfig.consecutiveErrors || 0) >= (agentConfig.pauseOnErrorStreak || 5)) {
    return {
      allowed: false,
      code: 'CIRCUIT_BREAKER_OPEN',
      reason: `Agent paused by error circuit breaker after ${agentConfig.consecutiveErrors} consecutive failures.`,
    };
  }

  if (respectWorkingHours && !isWithinWorkingHours(agentConfig.workingHours, timezone, now)) {
    return {
      allowed: false,
      code: 'OUTSIDE_WORKING_HOURS',
      reason: `Current time is outside configured working hours (${agentConfig.workingHours?.start || '08:00'}-${agentConfig.workingHours?.end || '18:00'} ${timezone}).`,
    };
  }

  if (usageToday && usageToday.actionsExecuted >= (agentConfig.dailyActionLimit || 60)) {
    return {
      allowed: false,
      code: 'DAILY_ACTION_LIMIT_REACHED',
      reason: `Daily agent action budget reached (${usageToday.actionsExecuted}/${agentConfig.dailyActionLimit || 60}).`,
    };
  }

  return { allowed: true, code: 'ALLOWED', reason: 'Within configured policy boundaries.' };
}

export function evaluateTaskPermission({
  taskType,
  agentConfig,
  triggerType = 'MANUAL',
  lead = null,
  outreachEmail = null,
  followUp = null,
  gmailStatus = { connected: false },
  usageToday = null,
  dryRun = false,
}) {
  if (agentConfig?.autonomyLevel === 'DISABLED') {
    return {
      allowed: false,
      outcomeStatus: 'SKIPPED',
      code: 'AUTONOMY_DISABLED',
      reason: 'Agent autonomy level is set to DISABLED.',
    };
  }

  if (
    agentConfig?.autonomyLevel === 'MANUAL_ONLY' &&
    triggerType === 'SCHEDULER'
  ) {
    return {
      allowed: false,
      outcomeStatus: 'SKIPPED',
      code: 'MANUAL_ONLY_POLICY',
      reason: 'Background execution blocked by MANUAL_ONLY autonomy setting.',
    };
  }

  if (usageToday) {
    if (usageToday.actionsExecuted >= (agentConfig.dailyActionLimit || 60)) {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'DAILY_ACTION_LIMIT_REACHED',
        reason: `Daily action ceiling reached (${usageToday.actionsExecuted}/${agentConfig.dailyActionLimit || 60}).`,
      };
    }

    const aiTaskTypes = new Set([
      'DISCOVER_PROSPECTS',
      'RESEARCH_COMPANY',
      'QUALIFY_LEAD',
      'GENERATE_OUTREACH',
      'CLASSIFY_REPLY',
    ]);
    if (aiTaskTypes.has(taskType)) {
      if (usageToday.aiCallsUsed >= (agentConfig.dailyAiCallLimit || 40)) {
        return {
          allowed: false,
          outcomeStatus: 'SKIPPED',
          code: 'DAILY_AI_LIMIT_REACHED',
          reason: `Daily Gemini AI call ceiling reached (${usageToday.aiCallsUsed}/${agentConfig.dailyAiCallLimit || 40}).`,
        };
      }
      if (usageToday.estimatedTokens >= (agentConfig.dailyTokenBudget || 150000)) {
        return {
          allowed: false,
          outcomeStatus: 'SKIPPED',
          code: 'DAILY_TOKEN_BUDGET_REACHED',
          reason: `Daily AI token budget reached (${usageToday.estimatedTokens}/${agentConfig.dailyTokenBudget || 150000}).`,
        };
      }
    }

    if (
      (taskType === 'DISCOVER_PROSPECTS' || taskType === 'SAVE_PROSPECT') &&
      usageToday.leadsDiscovered >= (agentConfig.dailyLeadLimit || 30)
    ) {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'DAILY_LEAD_LIMIT_REACHED',
        reason: `Daily lead limit reached (${usageToday.leadsDiscovered}/${agentConfig.dailyLeadLimit || 30}).`,
      };
    }

    if (
      (taskType === 'SEND_APPROVED_OUTREACH' || taskType === 'SEND_APPROVED_FOLLOWUP') &&
      usageToday.emailsSent >= (agentConfig.dailyEmailLimit || 25)
    ) {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'DAILY_EMAIL_LIMIT_REACHED',
        reason: `Daily email send ceiling reached (${usageToday.emailsSent}/${agentConfig.dailyEmailLimit || 25}).`,
      };
    }
  }

  // Opt-out / ineligible lead guard on outreach & campaign actions
  if (
    lead &&
    ['ATTACH_TO_CAMPAIGN', 'GENERATE_OUTREACH', 'SEND_APPROVED_OUTREACH', 'SCHEDULE_FOLLOWUP', 'SEND_APPROVED_FOLLOWUP'].includes(
      taskType
    )
  ) {
    if (lead.optedOut || ACTIVE_LEAD_EXCLUSIONS.has(lead.leadStatus)) {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'LEAD_INELIGIBLE',
        reason: lead.optedOut
          ? 'Lead has opted out of communication.'
          : `Lead status is ${lead.leadStatus}.`,
      };
    }
  }

  // Stage-specific autonomy checks
  if (taskType === 'RESEARCH_COMPANY') {
    const mode = normalizeAutonomyMode(agentConfig?.researchAutonomy, 'AUTONOMOUS');
    if (agentConfig?.autoResearchEnabled === false || mode === 'DISABLED') {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'STAGE_DISABLED',
        reason: 'Autonomous company research is disabled by policy.',
      };
    }
  }

  if (taskType === 'QUALIFY_LEAD') {
    const mode = normalizeAutonomyMode(agentConfig?.qualificationAutonomy, 'AUTONOMOUS');
    if (agentConfig?.autoQualifyEnabled === false || mode === 'DISABLED') {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'STAGE_DISABLED',
        reason: 'Autonomous lead qualification is disabled by policy.',
      };
    }
  }

  if (taskType === 'GENERATE_OUTREACH') {
    const mode = normalizeAutonomyMode(agentConfig?.emailGenerationAutonomy, 'AUTONOMOUS');
    if (agentConfig?.autoGenerateOutreach === false || mode === 'DISABLED') {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'STAGE_DISABLED',
        reason: 'AI email generation is disabled by policy.',
      };
    }
    if (lead && lead.leadScore < (agentConfig?.minimumLeadScore ?? 75)) {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'BELOW_MIN_LEAD_SCORE',
        reason: `Lead score (${lead.leadScore}) is below minimum agent threshold (${agentConfig?.minimumLeadScore ?? 75}).`,
      };
    }
  }

  if (taskType === 'SCHEDULE_FOLLOWUP') {
    const mode = normalizeAutonomyMode(agentConfig?.followUpAutonomy, 'APPROVAL_REQUIRED');
    if (mode === 'DISABLED') {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'STAGE_DISABLED',
        reason: 'Follow-up automation is disabled by policy.',
      };
    }
  }

  // Strict unbypassable external email dispatch invariant
  if (taskType === 'SEND_APPROVED_OUTREACH' || taskType === 'SEND_APPROVED_FOLLOWUP') {
    if (dryRun) {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'DRY_RUN_NO_SEND',
        reason: 'Dry-run mode never executes external email delivery.',
      };
    }
    if (!gmailStatus?.connected) {
      return {
        allowed: false,
        outcomeStatus: 'AWAITING_APPROVAL',
        code: 'GMAIL_NOT_CONNECTED',
        reason: 'Gmail OAuth is not connected; approved emails remain queued safely without fake sends.',
      };
    }

    const record = taskType === 'SEND_APPROVED_OUTREACH' ? outreachEmail : followUp;
    const isApproved = Boolean(record && record.status === 'APPROVED' && record.approvedAt);
    if (!isApproved || agentConfig?.requireHumanApprovalForSend !== false && !isApproved) {
      return {
        allowed: false,
        outcomeStatus: 'AWAITING_APPROVAL',
        code: 'HUMAN_APPROVAL_REQUIRED',
        reason: 'External email sending is blocked until an operator explicitly approves the draft.',
      };
    }

    const sendMode = normalizeAutonomyMode(agentConfig?.emailSendingApproval, 'APPROVAL_REQUIRED');
    if (sendMode === 'DISABLED') {
      return {
        allowed: false,
        outcomeStatus: 'SKIPPED',
        code: 'STAGE_DISABLED',
        reason: 'Email sending is disabled by agent policy.',
      };
    }
  }

  return {
    allowed: true,
    outcomeStatus: 'PENDING',
    code: 'ALLOWED',
    reason: 'Permitted within configured autonomy boundaries.',
  };
}
