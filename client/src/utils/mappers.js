const LEAD_STATUS_TO_UI = {
  NEW: 'New',
  RESEARCHING: 'Researching',
  QUALIFIED: 'Qualified',
  UNQUALIFIED: 'Unqualified',
  CONTACTED: 'Contacted',
  INTERESTED: 'Interested',
  MEETING: 'Meeting',
  CLOSED: 'Closed',
  SUPPRESSED: 'Suppressed',
};

const LEAD_STATUS_TO_API = Object.fromEntries(
  Object.entries(LEAD_STATUS_TO_UI).map(([k, v]) => [v, k])
);

const RESEARCH_TO_UI = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
};

const CAMPAIGN_STATUS_TO_UI = {
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending Approval',
  READY: 'Ready',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
};

const CAMPAIGN_STATUS_TO_API = Object.fromEntries(
  Object.entries(CAMPAIGN_STATUS_TO_UI).map(([k, v]) => [v, k])
);

const OUTREACH_STATUS_TO_UI = {
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending Approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SCHEDULED: 'Scheduled',
  SENT: 'Sent',
  BOUNCED: 'Bounced',
  FAILED: 'Failed',
};

const OUTREACH_STATUS_TO_API = Object.fromEntries(
  Object.entries(OUTREACH_STATUS_TO_UI).map(([k, v]) => [v, k])
);

const FOLLOWUP_STATUS_TO_UI = {
  PENDING_APPROVAL: 'Pending Approval',
  APPROVED: 'Approved',
  DUE_TODAY: 'Due Today',
  UPCOMING: 'Upcoming',
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const FOLLOWUP_STATUS_TO_API = Object.fromEntries(
  Object.entries(FOLLOWUP_STATUS_TO_UI).map(([k, v]) => [v, k])
);

const CLASSIFICATION_TO_UI = {
  INTERESTED: 'Interested',
  MEETING_REQUEST: 'Meeting Request',
  PRICING_INQUIRY: 'Pricing Inquiry',
  INFORMATION_REQUEST: 'Information Request',
  NEEDS_MORE_INFO: 'Needs More Information',
  OBJECTION: 'Objection',
  NOT_INTERESTED: 'Not Interested',
  UNSUBSCRIBE: 'Unsubscribe',
  OUT_OF_OFFICE: 'Out of Office',
  UNCLEAR: 'Unclear',
};

const AGENT_STATUS_TO_UI = {
  IDLE: 'Idle',
  RUNNING: 'Running',
  PAUSED: 'Paused',
  STOPPED: 'Stopped',
};

const AGENT_STATUS_TO_API = Object.fromEntries(
  Object.entries(AGENT_STATUS_TO_UI).map(([k, v]) => [v, k])
);

const ACTIVITY_STATUS_TO_UI = {
  SUCCESS: 'Success',
  INFO: 'Info',
  WARNING: 'Warning',
  ERROR: 'Error',
};

const PRIORITY_TO_UI = {
  HIGH_PRIORITY: 'High Priority',
  MEDIUM_PRIORITY: 'Medium Priority',
  LOW_PRIORITY: 'Low Priority',
};

export function resolvePriorityLevel(priorityLevel, score) {
  if (priorityLevel && PRIORITY_TO_UI[priorityLevel]) return priorityLevel;
  const n = Number(score) || 0;
  if (n >= 80) return 'HIGH_PRIORITY';
  if (n >= 60) return 'MEDIUM_PRIORITY';
  return 'LOW_PRIORITY';
}

export const toApiLeadStatus = (label) => LEAD_STATUS_TO_API[label] || label;
export const toApiCampaignStatus = (label) => CAMPAIGN_STATUS_TO_API[label] || label;
export const toApiOutreachStatus = (label) => OUTREACH_STATUS_TO_API[label] || label;
export const toApiFollowUpStatus = (label) => FOLLOWUP_STATUS_TO_API[label] || label;
export const toApiAgentStatus = (label) => AGENT_STATUS_TO_API[label] || label;

export function formatShortDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toISOString().replace('T', ' ').slice(0, 16);
}

export function mapLeadFromApi(lead) {
  const company = lead.company || {};
  const priorityLevel = resolvePriorityLevel(lead.priorityLevel, lead.leadScore);
  return {
    id: lead.id,
    campaignId: lead.campaignId,
    companyId: lead.companyId,
    firstName: lead.firstName,
    lastName: lead.lastName,
    company: company.name || 'Independent',
    website: company.website || '',
    contactName: `${lead.firstName} ${lead.lastName}`.trim(),
    contactRole: lead.jobTitle || 'Contact',
    contactEmail: lead.email || 'No email',
    phone: lead.phone || '',
    linkedinUrl: lead.linkedinUrl || '',
    industry: company.industry || 'General',
    country: company.country || 'Unknown',
    city: company.location || 'Remote',
    companySize: company.companySize || 'Unknown',
    leadScore: lead.leadScore,
    priorityLevel,
    priorityLabel: PRIORITY_TO_UI[priorityLevel] || 'Low Priority',
    lastQualifiedAt: lead.lastQualifiedAt || null,
    optedOut: Boolean(lead.optedOut),
    optedOutAt: lead.optedOutAt || null,
    optOutReason: lead.optOutReason || '',
    qualificationStatus: lead.qualificationStatus,
    status: LEAD_STATUS_TO_UI[lead.leadStatus] || lead.leadStatus,
    researchStatus: RESEARCH_TO_UI[company.researchStatus] || 'Pending',
    lastActivity: formatShortDateTime(lead.lastActivityAt || lead.updatedAt),
    businessModel: company.businessModel || company.description || 'No business model saved yet.',
    technologies: Array.isArray(company.technologies) ? company.technologies : [],
    qualificationExplanation: lead.qualificationExplanation || lead.notes || 'Pending qualification analysis.',
    researchSummary: company.description || 'No company overview recorded yet.',
    painPoints: Array.isArray(company.painPoints) ? company.painPoints : [],
    aiOpportunity: company.automationOpportunities || 'No automation opportunities recorded yet.',
    sources: Array.isArray(company.sources) ? company.sources : [],
    notes: lead.notes || '',
    timeline: [
      {
        id: `t-upd-${lead.id}`,
        time: formatShortDateTime(lead.lastActivityAt || lead.updatedAt),
        event: `Current status: ${LEAD_STATUS_TO_UI[lead.leadStatus] || lead.leadStatus}`,
      },
      {
        id: `t-crt-${lead.id}`,
        time: formatShortDateTime(lead.createdAt),
        event: `Created via ${lead.source || 'Database'}`,
      },
    ],
  };
}

export function mapCompanyFromApi(company) {
  return {
    id: company.id,
    company: company.name,
    name: company.name,
    website: company.website || '',
    industry: company.industry || 'General',
    city: company.location || '',
    country: company.country || '',
    companySize: company.companySize || 'Unknown',
    researchStatus: RESEARCH_TO_UI[company.researchStatus] || 'Pending',
    businessModel: company.businessModel || '',
    researchSummary: company.description || '',
    technologies: Array.isArray(company.technologies) ? company.technologies : [],
    painPoints: Array.isArray(company.painPoints) ? company.painPoints : [],
    aiOpportunity: company.automationOpportunities || '',
    sources: Array.isArray(company.sources) ? company.sources : [],
    leadsCount: company._count?.leads ?? company.leads?.length ?? 0,
  };
}

export function mapCampaignFromApi(c) {
  return {
    id: c.id,
    name: c.name,
    description: c.description || '',
    status: CAMPAIGN_STATUS_TO_UI[c.status] || c.status,
    targetIndustry: c.targetIndustry || 'General',
    targetCountry: c.targetCountry || 'Global',
    companySize: c.companySize || 'Any',
    leadScoreThreshold: c.minimumLeadScore,
    dailyEmailLimit: c.dailyEmailLimit,
    outreachGoal: c.goal || '',
    emailTone: c.emailTone || 'Consultative',
    followUpCount: c.followUpCount ?? 3,
    followUpDelayDays: c.followUpDelayDays ?? 3,
    createdAt: formatShortDateTime(c.createdAt).slice(0, 10),
    leadCount: c.leadCount ?? 0,
    sentCount: c.sentCount ?? 0,
    deliveredCount: c.deliveredCount ?? 0,
    bouncedCount: c.bouncedCount ?? 0,
    pendingApprovalCount: c.pendingApprovalCount ?? 0,
    approvedCount: c.approvedCount ?? 0,
    failedCount: c.failedCount ?? 0,
    replyCount: c.replyCount ?? 0,
    interestedCount: c.interestedCount ?? 0,
    replyRate: c.replyRate ?? 0,
  };
}

export function mapOutreachFromApi(item) {
  const lead = item.lead || {};
  return {
    id: item.id,
    leadId: item.leadId,
    campaignId: item.campaignId,
    followUpId: item.followUpId || null,
    emailType: item.emailType || 'INITIAL',
    recipientName: lead.firstName ? `${lead.firstName} ${lead.lastName}`.trim() : item.recipientEmail,
    recipientEmail: item.recipientEmail,
    leadOptedOut: Boolean(lead.optedOut || lead.leadStatus === 'SUPPRESSED'),
    company: lead.company?.name || 'Independent',
    campaignName: item.campaign?.name || 'General',
    subject: item.subject,
    body: item.body,
    status: OUTREACH_STATUS_TO_UI[item.status] || item.status,
    deliveryStatus: item.deliveryStatus || 'PENDING',
    aiGenerated: Boolean(item.aiGenerated),
    verifiedFactsUsed: Array.isArray(item.verifiedFactsUsed) ? item.verifiedFactsUsed : [],
    assumptionsUsed: Array.isArray(item.assumptionsUsed) ? item.assumptionsUsed : [],
    modelUsed: item.modelUsed || null,
    approvedByName: item.approvedByName || null,
    approvedAt: item.approvedAt || null,
    rejectedAt: item.rejectedAt || null,
    rejectionReason: item.rejectionReason || null,
    gmailMessageId: item.gmailMessageId || null,
    gmailThreadId: item.gmailThreadId || null,
    errorMessage: item.errorMessage || null,
    sendAttempts: item.sendAttempts ?? 0,
    date: formatShortDateTime(item.sentAt || item.scheduledAt || item.updatedAt),
  };
}

export function mapFollowUpFromApi(fu) {
  const lead = fu.lead || {};
  const linkedEmail = Array.isArray(fu.outreachEmails) ? fu.outreachEmails[0] || null : null;
  return {
    id: fu.id,
    leadId: fu.leadId,
    campaignId: fu.campaignId,
    leadName: lead.firstName ? `${lead.firstName} ${lead.lastName}`.trim() : 'Lead',
    leadEmail: lead.email || '',
    leadOptedOut: Boolean(
      lead.optedOut || ['SUPPRESSED', 'UNQUALIFIED', 'CLOSED'].includes(lead.leadStatus)
    ),
    company: lead.company?.name || 'Independent',
    campaignName: fu.campaign?.name || 'General',
    followUpNumber: fu.sequenceNumber,
    intervalDays: fu.intervalDays ?? 3,
    scheduledDate: formatShortDateTime(fu.scheduledAt).slice(0, 10),
    status: FOLLOWUP_STATUS_TO_UI[fu.status] || fu.status,
    subject: fu.subject || '',
    messagePreview: fu.message,
    aiGenerated: Boolean(fu.aiGenerated),
    approvedAt: fu.approvedAt || null,
    sentAt: fu.sentAt || null,
    cancelledReason: fu.cancelledReason || '',
    attemptCount: fu.attemptCount ?? 0,
    maxAttempts: fu.maxAttempts ?? 3,
    nextRetryAt: fu.nextRetryAt || null,
    lastAttemptAt: fu.lastAttemptAt || null,
    lastError: fu.lastError || '',
    executions: Array.isArray(fu.executions)
      ? fu.executions.map((ex) => ({
          id: ex.id,
          status: ex.status,
          attemptNumber: ex.attemptNumber,
          errorCode: ex.errorCode || null,
          errorMessage: ex.errorMessage || null,
          executedAt: ex.executedAt,
          metadata: ex.metadata || null,
        }))
      : [],
    linkedOutreachStatus: linkedEmail?.status || null,
  };
}

export function mapConversationFromApi(conv) {
  const lead = conv.lead || {};
  return {
    id: conv.id,
    leadId: conv.leadId,
    campaignId: conv.campaignId,
    gmailThreadId: conv.gmailThreadId || null,
    contactName: lead.firstName ? `${lead.firstName} ${lead.lastName}`.trim() : 'Contact',
    contactEmail: lead.email || '',
    leadOptedOut: Boolean(lead.optedOut || lead.leadStatus === 'SUPPRESSED'),
    company: lead.company?.name || 'Independent',
    subject: conv.subject,
    classification: CLASSIFICATION_TO_UI[conv.classification] || conv.classification,
    unread: conv.unread,
    archived: conv.status === 'ARCHIVED',
    updatedAt: formatShortDateTime(conv.lastMessageAt || conv.updatedAt),
    suggestedReply: conv.suggestedReply || '',
    suggestedNextAction: conv.suggestedNextAction || '',
    aiConfidence: conv.aiConfidence ?? null,
    aiRationale: conv.aiRationale || '',
    objectionTopic: conv.objectionTopic || '',
    outOfOfficeUntil: conv.outOfOfficeUntil ? formatShortDateTime(conv.outOfOfficeUntil).slice(0, 10) : '',
    classifiedAt: conv.classifiedAt || null,
    messages: (conv.messages || []).map((m) => ({
      id: m.id,
      sender: m.senderName || m.senderType,
      direction: m.senderType === 'LEAD' ? 'inbound' : 'outbound',
      isBounce: Boolean(m.isBounce),
      timestamp: formatShortDateTime(m.sentAt || m.createdAt),
      body: m.body,
    })),
  };
}

export function mapActivityFromApi(log) {
  return {
    id: log.id,
    timestamp: formatShortDateTime(log.createdAt),
    type: log.action,
    action: log.description || log.action,
    agent: log.agentName || 'System',
    lead: log.entityType ? `${log.entityType}` : 'Workspace',
    campaign: 'Database',
    status: ACTIVITY_STATUS_TO_UI[log.status] || log.status,
    details: log.description,
  };
}

export function mapAgentConfigFromApi(cfg, metrics = {}) {
  return {
    id: cfg.id,
    status: AGENT_STATUS_TO_UI[cfg.status] || 'Paused',
    autonomyLevel: cfg.autonomyLevel || 'APPROVAL_REQUIRED',
    consecutiveErrors: cfg.consecutiveErrors ?? 0,
    lastRunAt: cfg.lastRunAt || null,
    currentGoal: cfg.goal,
    currentTask:
      cfg.status === 'RUNNING'
        ? 'Executing bounded discovery, qualification, outreach drafting & reply monitoring within policy limits'
        : cfg.status === 'PAUSED'
          ? 'Paused — manual autonomous runs remain available'
          : cfg.status === 'STOPPED'
            ? 'Stopped (kill switch active)'
            : 'Idle — ready for scheduled or manual autonomous runs',
    nextAction:
      cfg.requireHumanApprovalForSend !== false
        ? 'External emails require explicit operator approval before Gmail dispatch'
        : 'Operating within configured policy bounds',
    progressPercent: Math.min(
      100,
      Math.round(((metrics.totalLeads || 0) / Math.max(1, cfg.targetLeadCount || 25)) * 100)
    ),
    leadsProcessed: metrics.totalLeads || 0,
    emailsSent: metrics.sentEmails || 0,
    lastActivity: formatShortDateTime(cfg.lastRunAt || cfg.updatedAt),
    goalConfig: {
      agentName: cfg.agentName,
      campaignGoal: cfg.goal,
      targetIndustry: cfg.targetIndustry,
      targetCountry: cfg.targetCountry,
      companySize: cfg.companySize,
      targetCustomerProfile: cfg.targetCustomerProfile,
      businessServicesOffered: cfg.servicesOffered,
      targetLeadCount: cfg.targetLeadCount,
    },
    autonomyConfig: {
      autonomyLevel: cfg.autonomyLevel || 'APPROVAL_REQUIRED',
      researchAutonomy: cfg.researchAutonomy,
      qualificationAutonomy: cfg.qualificationAutonomy,
      emailGenerationAutonomy: cfg.emailGenerationAutonomy,
      emailSendingApproval: cfg.emailSendingApproval,
      followUpAutonomy: cfg.followUpAutonomy,
      replyHandlingAutonomy: cfg.replyHandlingAutonomy,
      autoResearchEnabled: cfg.autoResearchEnabled ?? true,
      autoQualifyEnabled: cfg.autoQualifyEnabled ?? true,
      autoCampaignAssign: cfg.autoCampaignAssign ?? false,
      autoGenerateOutreach: cfg.autoGenerateOutreach ?? true,
      autoSendApprovedOnly: cfg.autoSendApprovedOnly ?? true,
      requireHumanApprovalForSend: cfg.requireHumanApprovalForSend ?? true,
    },
    limitsConfig: {
      dailyLeadLimit: cfg.dailyLeadLimit,
      dailyEmailLimit: cfg.dailyEmailLimit,
      dailyAiCallLimit: cfg.dailyAiCallLimit ?? 40,
      dailyActionLimit: cfg.dailyActionLimit ?? 60,
      dailyTokenBudget: cfg.dailyTokenBudget ?? 150000,
      maxFollowUps: cfg.maximumFollowUps,
      minLeadScore: cfg.minimumLeadScore,
      maxRetryAttempts: cfg.maxRetryAttempts ?? 3,
      pauseOnErrorStreak: cfg.pauseOnErrorStreak ?? 5,
      workingHoursStart: cfg.workingHours?.start || '08:00',
      workingHoursEnd: cfg.workingHours?.end || '18:00',
    },
  };
}
