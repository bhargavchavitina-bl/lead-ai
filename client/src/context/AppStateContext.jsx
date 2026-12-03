import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  activityService,
  agentService,
  campaignsService,
  companiesService,
  conversationsService,
  dashboardService,
  discoveryService,
  followUpsService,
  icpService,
  leadsService,
  outreachService,
  researchService,
} from '../services/workspaceService.js';
import {
  mapActivityFromApi,
  mapAgentConfigFromApi,
  mapCampaignFromApi,
  mapCompanyFromApi,
  mapConversationFromApi,
  mapFollowUpFromApi,
  mapLeadFromApi,
  mapOutreachFromApi,
  toApiAgentStatus,
  toApiCampaignStatus,
  toApiFollowUpStatus,
  toApiLeadStatus,
  toApiOutreachStatus,
} from '../utils/mappers.js';
import { useAuth } from './AuthContext.jsx';

const DEFAULT_AGENT_STATE = {
  id: null,
  status: 'Paused',
  currentGoal: 'Loading configuration...',
  currentTask: 'Connecting to backend...',
  nextAction: 'Phase 4 will attach Gemini reasoning',
  progressPercent: 0,
  leadsProcessed: 0,
  emailsSent: 0,
  lastActivity: '',
  goalConfig: {
    agentName: 'Atlas B2B Scout v1',
    campaignGoal: '',
    targetIndustry: '',
    targetCountry: '',
    companySize: '',
    targetCustomerProfile: '',
    businessServicesOffered: '',
    targetLeadCount: 25,
  },
  autonomyConfig: {
    researchAutonomy: 'Autonomous (Manual Trigger)',
    qualificationAutonomy: 'Autonomous (Manual Trigger)',
    emailGenerationAutonomy: 'Autonomous (Manual Trigger)',
    emailSendingApproval: 'Require Human Approval',
    followUpAutonomy: 'Require Human Approval',
    replyHandlingAutonomy: 'Classify & Draft Only',
  },
  limitsConfig: {
    dailyLeadLimit: 30,
    dailyEmailLimit: 25,
    maxFollowUps: 3,
    minLeadScore: 75,
    workingHoursStart: '08:00',
    workingHoursEnd: '18:00',
  },
  simulatedMilestones: [],
};

const EMPTY_METRICS = {
  totalLeads: 0,
  qualifiedLeads: 0,
  sentEmails: 0,
  failedEmails: 0,
  deliveryRate: 100,
  totalReplies: 0,
  replyRate: 0,
  interestedCount: 0,
  interestedReplyRate: 0,
  meetingsCount: 0,
  conversionRate: 0,
};

const AppStateContext = createContext(null);

export function AppStateProvider({ children }) {
  const { user, isAuthenticated, updateUserProfile } = useAuth();

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [leads, setLeads] = useState([]);
  const [outreachEmails, setOutreachEmails] = useState([]);
  const [inboxConversations, setInboxConversations] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [agentState, setAgentState] = useState(DEFAULT_AGENT_STATE);
  const [icpProfile, setIcpProfile] = useState(null);
  const [researchReports, setResearchReports] = useState([]);
  const [activeResearchJobs, setActiveResearchJobs] = useState({});
  const [discoveryJobs, setDiscoveryJobs] = useState([]);
  const [activeDiscoveryJob, setActiveDiscoveryJob] = useState(null);
  const pollTimersRef = useRef(new Set());
  const [derivedMetrics, setDerivedMetrics] = useState(EMPTY_METRICS);
  const [overviewCharts, setOverviewCharts] = useState({
    timeline: [],
    scoreBuckets: [],
    replyDistribution: [],
  });
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((title, description, tone = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshAll = useCallback(async ({ silent = false } = {}) => {
    if (!isAuthenticated) return;
    if (!silent) setIsLoading(true);
    setLoadError(null);

    try {
      const [
        overview,
        leadsRes,
        companiesRes,
        campaignsItems,
        icpRes,
        discoveryRes,
      ] = await Promise.all([
        dashboardService.getOverview(),
        leadsService.list({ limit: 100 }),
        companiesService.list({ limit: 100 }),
        campaignsService.list(),
        icpService.get(),
        discoveryService.listJobs({ limit: 20 }),
      ]);

      const [
        outreachItems,
        followUpItems,
        conversationItems,
        activityRes,
        reportsRes,
      ] = await Promise.all([
        outreachService.list(),
        followUpsService.list(),
        conversationsService.list(),
        activityService.list({ limit: 100 }),
        researchService.listReports({ limit: 50 }),
      ]);

      setDerivedMetrics(overview.metrics || EMPTY_METRICS);
      setOverviewCharts(
        overview.charts || { timeline: [], scoreBuckets: [], replyDistribution: [] }
      );
      setLeads((leadsRes.items || []).map(mapLeadFromApi));
      setCompanies((companiesRes.items || []).map(mapCompanyFromApi));
      setCampaigns((campaignsItems || []).map(mapCampaignFromApi));
      setOutreachEmails((outreachItems || []).map(mapOutreachFromApi));
      setFollowUps((followUpItems || []).map(mapFollowUpFromApi));
      setInboxConversations((conversationItems || []).map(mapConversationFromApi));

      const mappedActivity = (activityRes.items || []).map(mapActivityFromApi);
      setActivityLogs(mappedActivity);
      setIcpProfile(icpRes || null);
      setResearchReports(reportsRes?.items || []);
      setDiscoveryJobs(discoveryRes?.items || []);

      if (overview.agentConfig) {
        const mappedAgent = mapAgentConfigFromApi(overview.agentConfig, overview.metrics);
        mappedAgent.simulatedMilestones = mappedActivity.slice(0, 6).map((a) => ({
          id: a.id,
          stage: a.type,
          detail: a.action,
          time: a.timestamp.slice(11, 16),
        }));
        setAgentState(mappedAgent);
      }
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load workspace data.');
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshAll();
    } else {
      setCampaigns([]);
      setCompanies([]);
      setLeads([]);
      setOutreachEmails([]);
      setInboxConversations([]);
      setFollowUps([]);
      setActivityLogs([]);
      setIcpProfile(null);
      setResearchReports([]);
      setActiveResearchJobs({});
      setDiscoveryJobs([]);
      setActiveDiscoveryJob(null);
      setAgentState(DEFAULT_AGENT_STATE);
      setDerivedMetrics(EMPTY_METRICS);
      setLoadError(null);
    }
  }, [isAuthenticated, refreshAll]);

  useEffect(() => {
    const timers = pollTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  // --- Agent configuration ---
  const setAgentLifecycle = useCallback(
    async (nextStatusLabel) => {
      try {
        await agentService.updateConfig({ status: toApiAgentStatus(nextStatusLabel) });
        await refreshAll({ silent: true });
        notify(
          `Agent ${nextStatusLabel}`,
          'Agent status persisted in PostgreSQL.',
          nextStatusLabel === 'Running' ? 'success' : 'info'
        );
      } catch (err) {
        notify('Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  const updateAgentConfig = useCallback(
    async (sectionKey, values) => {
      try {
        const payload =
          sectionKey === 'goalConfig'
            ? {
                agentName: values.agentName,
                goal: values.campaignGoal,
                targetIndustry: values.targetIndustry,
                targetCountry: values.targetCountry,
                companySize: values.companySize,
                targetCustomerProfile: values.targetCustomerProfile,
                servicesOffered: values.businessServicesOffered,
                targetLeadCount: Number(values.targetLeadCount),
              }
            : sectionKey === 'autonomyConfig'
              ? {
                  researchAutonomy: values.researchAutonomy,
                  qualificationAutonomy: values.qualificationAutonomy,
                  emailGenerationAutonomy: values.emailGenerationAutonomy,
                  emailSendingApproval: values.emailSendingApproval,
                  followUpAutonomy: values.followUpAutonomy,
                  replyHandlingAutonomy: values.replyHandlingAutonomy,
                }
              : {
                  dailyLeadLimit: Number(values.dailyLeadLimit),
                  dailyEmailLimit: Number(values.dailyEmailLimit),
                  maximumFollowUps: Number(values.maxFollowUps),
                  minimumLeadScore: Number(values.minLeadScore),
                  workingHours: {
                    start: values.workingHoursStart || '08:00',
                    end: values.workingHoursEnd || '18:00',
                  },
                };

        await agentService.updateConfig(payload);
        await refreshAll({ silent: true });
        notify('Agent Configuration Saved', 'Changes saved to Supabase PostgreSQL.', 'success');
      } catch (err) {
        notify('Save Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Leads CRUD ---
  const createLead = useCallback(
    async (payload) => {
      const created = await leadsService.create(payload);
      await refreshAll({ silent: true });
      notify('Lead Created', `${created.firstName} ${created.lastName} saved to database.`, 'success');
      return mapLeadFromApi(created);
    },
    [notify, refreshAll]
  );

  const updateLeadStatus = useCallback(
    async (leadIds, nextStatusLabel) => {
      const ids = Array.isArray(leadIds) ? leadIds : [leadIds];
      const apiStatus = toApiLeadStatus(nextStatusLabel);
      const qualUpdate =
        apiStatus === 'QUALIFIED'
          ? { qualificationStatus: 'QUALIFIED' }
          : apiStatus === 'UNQUALIFIED'
            ? { qualificationStatus: 'UNQUALIFIED' }
            : {};

      try {
        await Promise.all(
          ids.map((id) => leadsService.update(id, { leadStatus: apiStatus, ...qualUpdate }))
        );
        await refreshAll({ silent: true });
        notify('Lead Status Updated', `${ids.length} lead(s) updated in database.`, 'success');
      } catch (err) {
        notify('Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  const updateLeadDetails = useCallback(
    async (id, payload) => {
      const updated = await leadsService.update(id, payload);
      await refreshAll({ silent: true });
      notify('Lead Updated', `${updated.firstName} ${updated.lastName} changes saved.`, 'success');
      return mapLeadFromApi(updated);
    },
    [notify, refreshAll]
  );

  const qualifyLead = useCallback(
    async (leadId) => {
      const result = await leadsService.qualify(leadId);
      await refreshAll({ silent: true });
      const qual = result.qualification;
      const tier =
        qual.priorityLevel === 'HIGH_PRIORITY'
          ? 'High Priority'
          : qual.priorityLevel === 'MEDIUM_PRIORITY'
            ? 'Medium Priority'
            : 'Low Priority';
      notify(
        'Lead AI Qualification Completed',
        `Score: ${qual.overallScore}/100 (${tier}) · Confidence: ${qual.confidenceLevel}.`,
        qual.overallScore >= 60 ? 'success' : 'info'
      );
      return result;
    },
    [notify, refreshAll]
  );

  const fetchLeadQualifications = useCallback(async (leadId) => {
    return leadsService.listQualifications(leadId);
  }, []);

  const deleteLead = useCallback(
    async (id) => {
      try {
        await leadsService.remove(id);
        await refreshAll({ silent: true });
        notify('Lead Deleted', 'Lead removed from database.', 'info');
      } catch (err) {
        notify('Delete Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Companies / Research ---
  const createCompanyProfile = useCallback(
    async ({ company, website, industry, location, country, companySize, description }) => {
      const created = await companiesService.create({
        name: company.trim(),
        website: website.startsWith('http') ? website.trim() : `https://${website.trim()}`,
        industry: industry?.trim() || 'B2B SaaS',
        location: location?.trim() || 'Remote',
        country: country?.trim() || 'United States',
        companySize: companySize?.trim() || '50-200 employees',
        description:
          description?.trim() ||
          `Saved company record for ${company.trim()} (ready for Phase 4 Gemini AI research).`,
        businessModel: `B2B company profile (${industry?.trim() || 'SaaS'})`,
        technologies: [],
        painPoints: ['Pending Gemini AI research discovery'],
        automationOpportunities: 'Click Run AI Research to generate Gemini automation opportunities.',
        researchStatus: 'COMPLETED',
        sources: [
          {
            label: website.replace(/^https?:\/\//i, ''),
            url: website.startsWith('http') ? website.trim() : `https://${website.trim()}`,
          },
        ],
      });
      await refreshAll({ silent: true });
      notify('Company Saved', `${created.name} persisted in PostgreSQL.`, 'success');
      return mapCompanyFromApi(created);
    },
    [notify, refreshAll]
  );

  const deleteCompanyProfile = useCallback(
    async (id) => {
      try {
        await companiesService.remove(id);
        await refreshAll({ silent: true });
        notify('Company Deleted', 'Company removed from PostgreSQL.', 'info');
      } catch (err) {
        notify('Delete Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Campaigns CRUD ---
  const createCampaign = useCallback(
    async (payload) => {
      const created = await campaignsService.create({
        name: payload.name,
        description: payload.description,
        targetIndustry: payload.targetIndustry,
        targetCountry: payload.targetCountry,
        companySize: payload.companySize,
        minimumLeadScore: Number(payload.leadScoreThreshold) || 70,
        dailyEmailLimit: Number(payload.dailyEmailLimit) || 25,
        goal: payload.outreachGoal,
        emailTone: payload.emailTone,
        followUpCount: Number(payload.followUpCount) || 3,
        followUpDelayDays: Number(payload.followUpDelayDays) || 3,
        status: toApiCampaignStatus(payload.status || 'Draft'),
      });
      await refreshAll({ silent: true });
      notify('Campaign Created', `"${created.name}" saved to PostgreSQL.`, 'success');
      return mapCampaignFromApi(created);
    },
    [notify, refreshAll]
  );

  const updateCampaign = useCallback(
    async (id, updates) => {
      try {
        const apiPayload = {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.description !== undefined ? { description: updates.description } : {}),
          ...(updates.targetIndustry !== undefined ? { targetIndustry: updates.targetIndustry } : {}),
          ...(updates.targetCountry !== undefined ? { targetCountry: updates.targetCountry } : {}),
          ...(updates.companySize !== undefined ? { companySize: updates.companySize } : {}),
          ...(updates.leadScoreThreshold !== undefined
            ? { minimumLeadScore: Number(updates.leadScoreThreshold) }
            : {}),
          ...(updates.dailyEmailLimit !== undefined
            ? { dailyEmailLimit: Number(updates.dailyEmailLimit) }
            : {}),
          ...(updates.outreachGoal !== undefined ? { goal: updates.outreachGoal } : {}),
          ...(updates.emailTone !== undefined ? { emailTone: updates.emailTone } : {}),
          ...(updates.followUpCount !== undefined
            ? { followUpCount: Number(updates.followUpCount) }
            : {}),
          ...(updates.followUpDelayDays !== undefined
            ? { followUpDelayDays: Number(updates.followUpDelayDays) }
            : {}),
          ...(updates.status !== undefined ? { status: toApiCampaignStatus(updates.status) } : {}),
        };
        await campaignsService.update(id, apiPayload);
        await refreshAll({ silent: true });
        notify('Campaign Updated', 'Saved changes to PostgreSQL.', 'success');
      } catch (err) {
        notify('Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  const deleteCampaign = useCallback(
    async (id) => {
      try {
        await campaignsService.remove(id);
        await refreshAll({ silent: true });
        notify('Campaign Deleted', 'Campaign removed from PostgreSQL.', 'info');
      } catch (err) {
        notify('Delete Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Outreach ---
  const updateOutreachEmail = useCallback(
    async (id, updates) => {
      try {
        await outreachService.update(id, {
          ...(updates.recipientEmail !== undefined ? { recipientEmail: updates.recipientEmail } : {}),
          ...(updates.subject !== undefined ? { subject: updates.subject } : {}),
          ...(updates.body !== undefined ? { body: updates.body } : {}),
          ...(updates.status !== undefined ? { status: toApiOutreachStatus(updates.status) } : {}),
        });
        await refreshAll({ silent: true });
      } catch (err) {
        notify('Outreach Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Conversations ---
  const toggleConversationRead = useCallback(
    async (id, unread) => {
      try {
        await conversationsService.update(id, { unread });
        await refreshAll({ silent: true });
      } catch (err) {
        notify('Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  const toggleConversationArchive = useCallback(
    async (id, archived) => {
      try {
        await conversationsService.update(id, { status: archived ? 'ARCHIVED' : 'OPEN' });
        await refreshAll({ silent: true });
        notify(
          archived ? 'Conversation Archived' : 'Conversation Restored',
          'Updated in PostgreSQL.',
          'info'
        );
      } catch (err) {
        notify('Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  const sendDemoInboxReply = useCallback(
    async (id, body) => {
      try {
        await conversationsService.sendMessage(id, { body });
        await refreshAll({ silent: true });
        notify('Reply Saved', 'Message stored in database (Gmail sending arrives in Phase 6).', 'success');
      } catch (err) {
        notify('Send Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Follow-ups CRUD ---
  const createFollowUp = useCallback(
    async (payload) => {
      const created = await followUpsService.create({
        ...payload,
        status: toApiFollowUpStatus(payload.status || 'Scheduled'),
      });
      await refreshAll({ silent: true });
      notify('Follow-up Scheduled', 'Saved to PostgreSQL.', 'success');
      return mapFollowUpFromApi(created);
    },
    [notify, refreshAll]
  );

  const updateFollowUp = useCallback(
    async (id, updates, toastTitle) => {
      try {
        await followUpsService.update(id, {
          ...(updates.scheduledDate
            ? { scheduledAt: new Date(`${updates.scheduledDate}T09:00:00Z`).toISOString() }
            : {}),
          ...(updates.status ? { status: toApiFollowUpStatus(updates.status) } : {}),
          ...(updates.subject !== undefined ? { subject: updates.subject } : {}),
          ...(updates.messagePreview !== undefined ? { message: updates.messagePreview } : {}),
        });
        await refreshAll({ silent: true });
        if (toastTitle) notify(toastTitle, 'Saved to PostgreSQL.', 'success');
      } catch (err) {
        notify('Follow-up Update Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  const deleteFollowUp = useCallback(
    async (id) => {
      try {
        await followUpsService.remove(id);
        await refreshAll({ silent: true });
        notify('Follow-up Deleted', 'Removed from PostgreSQL.', 'info');
      } catch (err) {
        notify('Delete Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll]
  );

  // --- Settings derived from User + AgentConfig ---
  const settings = useMemo(() => {
    const extra = user?.settingsJson || {};
    return {
      general: {
        workspaceName: user?.workspaceName || 'Autonomous Lead Studio',
        userName: user?.name || 'Operator',
        userEmail: user?.email || '',
        userRole: user?.role || 'USER',
        timezone: user?.timezone || 'America/Chicago',
        dateFormat: user?.dateFormat || 'YYYY-MM-DD',
      },
      agent: {
        defaultAutonomyMode: extra.agent?.defaultAutonomyMode || 'Bounded (Human Approval on Send)',
        requireApprovalBeforeSend: extra.agent?.requireApprovalBeforeSend ?? true,
        pauseOnUnknownReply: extra.agent?.pauseOnUnknownReply ?? true,
        maxConcurrentTasks: extra.agent?.maxConcurrentTasks ?? 3,
      },
      email: {
        gmailConnected: false,
        senderName: extra.email?.senderName || user?.name || 'Operator',
        senderAddress: extra.email?.senderAddress || user?.email || '',
        replyToAddress: extra.email?.replyToAddress || user?.email || '',
        signature: extra.email?.signature || '',
        trackOpensDemo: extra.email?.trackOpensDemo ?? true,
      },
      ai: {
        geminiConfigured: false,
        preferredModel: extra.ai?.preferredModel || 'gemini-3.5-flash-lite',
        temperature: extra.ai?.temperature || '0.3',
        maxOutputTokens: extra.ai?.maxOutputTokens || '2048',
      },
      limits: {
        dailyEmailLimit: agentState.limitsConfig.dailyEmailLimit,
        dailyLeadLimit: agentState.limitsConfig.dailyLeadLimit,
        maxFollowUpsPerLead: agentState.limitsConfig.maxFollowUps,
        maxAgentActionsPerHour: extra.limits?.maxAgentActionsPerHour ?? 40,
        requireApprovalOverThreshold: extra.limits?.requireApprovalOverThreshold ?? false,
      },
      notifications: {
        interestedLead: extra.notifications?.interestedLead ?? true,
        replyReceived: extra.notifications?.replyReceived ?? true,
        errorAlert: extra.notifications?.errorAlert ?? true,
        agentCompleted: extra.notifications?.agentCompleted ?? true,
      },
    };
  }, [user, agentState.limitsConfig]);

  const updateSettingsSection = useCallback(
    async (section, values) => {
      try {
        if (section === 'general') {
          await updateUserProfile({
            name: values.userName,
            workspaceName: values.workspaceName,
            timezone: values.timezone,
            dateFormat: values.dateFormat,
          });
        } else if (section === 'limits') {
          await agentService.updateConfig({
            dailyEmailLimit: Number(values.dailyEmailLimit),
            dailyLeadLimit: Number(values.dailyLeadLimit),
            maximumFollowUps: Number(values.maxFollowUpsPerLead),
          });
          await updateUserProfile({
            settingsJson: {
              ...(user?.settingsJson || {}),
              limits: {
                maxAgentActionsPerHour: Number(values.maxAgentActionsPerHour),
                requireApprovalOverThreshold: Boolean(values.requireApprovalOverThreshold),
              },
            },
          });
          await refreshAll({ silent: true });
        } else {
          await updateUserProfile({
            settingsJson: {
              ...(user?.settingsJson || {}),
              [section]: values,
            },
          });
        }
        notify('Settings Saved', 'Updated in Supabase PostgreSQL.', 'success');
      } catch (err) {
        notify('Settings Save Failed', err.message, 'warning');
      }
    },
    [notify, refreshAll, updateUserProfile, user?.settingsJson]
  );

  // Derived real notifications from database state
  const [readNotifIds, setReadNotifIds] = useState([]);
  const notifications = useMemo(() => {
    const items = [];
    const unreadConv = inboxConversations.filter((c) => c.unread && !c.archived);
    if (unreadConv.length > 0) {
      items.push({
        id: 'notif-inbox',
        title: `${unreadConv.length} Unread Conversation(s)`,
        description: `${unreadConv[0].contactName} at ${unreadConv[0].company}`,
        time: unreadConv[0].updatedAt.slice(11, 16),
        read: readNotifIds.includes('notif-inbox'),
        link: '/inbox',
      });
    }
    const pendingOutreach = outreachEmails.filter((e) => e.status === 'Pending Approval');
    if (pendingOutreach.length > 0) {
      items.push({
        id: 'notif-outreach',
        title: `${pendingOutreach.length} Email(s) Pending Approval`,
        description: 'Review and approve queued outreach drafts.',
        time: 'Active',
        read: readNotifIds.includes('notif-outreach'),
        link: '/outreach',
      });
    }
    const dueFu = followUps.filter((f) => f.status === 'Due Today');
    if (dueFu.length > 0) {
      items.push({
        id: 'notif-followups',
        title: `${dueFu.length} Follow-up(s) Due Today`,
        description: `${dueFu[0].leadName} · ${dueFu[0].company}`,
        time: 'Today',
        read: readNotifIds.includes('notif-followups'),
        link: '/follow-ups',
      });
    }
    return items;
  }, [inboxConversations, outreachEmails, followUps, readNotifIds]);

  const markNotificationRead = useCallback((id) => {
    setReadNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setReadNotifIds(notifications.map((n) => n.id));
  }, [notifications]);

  const setJobTracking = useCallback((report) => {
    if (!report) return;
    setActiveResearchJobs((prev) => {
      const next = { ...prev };
      if (report.companyId) next[`company:${report.companyId}`] = report;
      if (report.leadId) next[`lead:${report.leadId}`] = report;
      return next;
    });
  }, []);

  const pollResearchJob = useCallback(
    (reportId, targetName = 'Company') => {
      let attempts = 0;
      let consecutiveErrors = 0;

      const scheduleNext = (delayMs) => {
        const timerId = setTimeout(() => {
          pollTimersRef.current.delete(timerId);
          step();
        }, delayMs);
        pollTimersRef.current.add(timerId);
      };

      const step = async () => {
        attempts += 1;
        try {
          const res = await researchService.getJobStatus(reportId);
          consecutiveErrors = 0;
          const report = res.report;
          setJobTracking(report);

          if (report.status === 'COMPLETED') {
            setResearchReports((prev) => [
              report,
              ...prev.filter((item) => item.id !== report.id),
            ]);
            await refreshAll({ silent: true });
            notify(
              'AI Research Completed',
              `${targetName}: Lead ${report.overallLeadScore}/100, ICP ${report.overallIcpScore}/100 (${report.confidenceLevel} confidence).`,
              'success'
            );
            return;
          }

          if (report.status === 'FAILED') {
            setResearchReports((prev) => [
              report,
              ...prev.filter((item) => item.id !== report.id),
            ]);
            await refreshAll({ silent: true });
            notify('AI Research Failed', report.errorMessage || 'Unable to complete research.', 'warning');
            return;
          }

          if (attempts < 120) {
            scheduleNext(1200);
          }
        } catch (err) {
          consecutiveErrors += 1;
          if (consecutiveErrors < 5 && attempts < 120) {
            scheduleNext(1500);
            return;
          }
          notify('Research Status Error', err.message, 'warning');
        }
      };

      scheduleNext(750);
    },
    [notify, refreshAll, setJobTracking]
  );

  const startCompanyResearchJob = useCallback(
    async (companyId, targetName) => {
      const res = await researchService.startForCompany(companyId);
      const report = res.report;
      setJobTracking(report);
      setResearchReports((prev) => [report, ...prev.filter((item) => item.id !== report.id)]);
      notify(
        res.duplicatePrevented ? 'Research Already Running' : 'AI Research Started',
        report.stageMessage || `Collecting evidence for ${targetName || 'company'}...`,
        'info'
      );
      pollResearchJob(report.id, targetName || report.company?.name || 'Company');
      return report;
    },
    [notify, pollResearchJob, setJobTracking]
  );

  const startLeadResearchJob = useCallback(
    async (leadId, targetName) => {
      const res = await researchService.startForLead(leadId);
      const report = res.report;
      setJobTracking(report);
      setResearchReports((prev) => [report, ...prev.filter((item) => item.id !== report.id)]);
      notify(
        res.duplicatePrevented ? 'Research Already Running' : 'Lead AI Research Started',
        report.stageMessage || `Analyzing ${targetName || 'lead'}...`,
        'info'
      );
      pollResearchJob(report.id, targetName || report.company?.name || 'Lead');
      return report;
    },
    [notify, pollResearchJob, setJobTracking]
  );

  const rerunResearchJob = useCallback(
    async (reportId, targetName) => {
      const res = await researchService.rerun(reportId);
      const report = res.report;
      setJobTracking(report);
      setResearchReports((prev) => [report, ...prev.filter((item) => item.id !== report.id)]);
      notify('Re-running AI Research', report.stageMessage || 'Starting fresh research run...', 'info');
      pollResearchJob(report.id, targetName || report.company?.name || 'Company');
      return report;
    },
    [notify, pollResearchJob, setJobTracking]
  );

  const deleteResearchReportById = useCallback(
    async (reportId) => {
      await researchService.remove(reportId);
      setResearchReports((prev) => prev.filter((item) => item.id !== reportId));
      setActiveResearchJobs((prev) => {
        const next = { ...prev };
        for (const [key, job] of Object.entries(next)) {
          if (job?.id === reportId) delete next[key];
        }
        return next;
      });
      notify('Report Deleted', 'Research report removed from history.', 'info');
    },
    [notify]
  );

  const updateIcpProfile = useCallback(
    async (payload) => {
      const updated = await icpService.update(payload);
      setIcpProfile(updated);
      notify('ICP Criteria Saved', 'Ideal Customer Profile rules updated in PostgreSQL.', 'success');
      return updated;
    },
    [notify]
  );

  const pollDiscoveryJob = useCallback(
    (jobId, industryLabel = 'Discovery') => {
      let attempts = 0;
      let consecutiveErrors = 0;

      const scheduleNext = (delayMs) => {
        const timerId = setTimeout(() => {
          pollTimersRef.current.delete(timerId);
          step();
        }, delayMs);
        pollTimersRef.current.add(timerId);
      };

      const step = async () => {
        attempts += 1;
        try {
          const job = await discoveryService.getJob(jobId);
          consecutiveErrors = 0;
          setActiveDiscoveryJob(job);

          if (job.status === 'COMPLETED') {
            await refreshAll({ silent: true });
            notify(
              'Lead Discovery Completed',
              `${industryLabel}: ${job.totalCandidatesFound} company prospect(s) verified (${job.totalQualified} qualified).`,
              'success'
            );
            return;
          }

          if (job.status === 'FAILED') {
            await refreshAll({ silent: true });
            notify('Lead Discovery Failed', job.errorMessage || 'Discovery failed.', 'warning');
            return;
          }

          if (attempts < 150) {
            scheduleNext(1500);
          }
        } catch (err) {
          consecutiveErrors += 1;
          if (consecutiveErrors < 5 && attempts < 150) {
            scheduleNext(1500);
            return;
          }
          notify('Discovery Status Error', err.message, 'warning');
        }
      };

      scheduleNext(900);
    },
    [notify, refreshAll]
  );

  const startDiscoveryJob = useCallback(
    async (criteria) => {
      const res = await discoveryService.startJob(criteria);
      const job = res.job;
      setActiveDiscoveryJob(job);
      setDiscoveryJobs((prev) => [job, ...prev.filter((item) => item.id !== job.id)]);
      notify(
        res.duplicatePrevented ? 'Discovery Already Running' : 'Lead Discovery Started',
        job.stageMessage || `Searching verified companies for ${criteria.industry}...`,
        'info'
      );
      if (['PENDING', 'SEARCHING', 'QUALIFYING'].includes(job.status)) {
        pollDiscoveryJob(job.id, job.industry);
      }
      return job;
    },
    [notify, pollDiscoveryJob]
  );

  const loadDiscoveryJob = useCallback(async (jobId) => {
    const job = await discoveryService.getJob(jobId);
    setActiveDiscoveryJob(job);
    return job;
  }, []);

  const saveDiscoveredProspect = useCallback(
    async (prospectId, overrides = {}) => {
      const res = await discoveryService.saveProspect(prospectId, overrides);
      setActiveDiscoveryJob((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          prospects: (prev.prospects || []).map((p) =>
            p.id === prospectId ? res.prospect : p
          ),
        };
      });
      await refreshAll({ silent: true });
      notify(
        'Prospect Saved to Workspace',
        `${res.company.name} saved as a persisted Lead (${res.lead.leadScore}/100).`,
        'success'
      );
      return res;
    },
    [notify, refreshAll]
  );

  const dismissDiscoveredProspect = useCallback(
    async (prospectId) => {
      const updated = await discoveryService.dismissProspect(prospectId);
      setActiveDiscoveryJob((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          prospects: (prev.prospects || []).map((p) =>
            p.id === prospectId ? updated : p
          ),
        };
      });
      notify('Prospect Dismissed', `${updated.companyName} marked as dismissed.`, 'info');
      return updated;
    },
    [notify]
  );

  const deleteDiscoveryJobById = useCallback(
    async (jobId) => {
      await discoveryService.deleteJob(jobId);
      setDiscoveryJobs((prev) => prev.filter((item) => item.id !== jobId));
      setActiveDiscoveryJob((prev) => (prev?.id === jobId ? null : prev));
      notify('Discovery Job Deleted', 'Discovery run removed from history.', 'info');
    },
    [notify]
  );

  const value = {
    isLoading,
    loadError,
    refreshAll,
    campaigns,
    companies,
    leads,
    outreachEmails,
    inboxConversations,
    followUps,
    activityLogs,
    agentState,
    icpProfile,
    researchReports,
    activeResearchJobs,
    discoveryJobs,
    activeDiscoveryJob,
    derivedMetrics,
    overviewCharts,
    settings,
    notifications,
    toasts,
    dismissToast,
    notify,
    setAgentLifecycle,
    updateAgentConfig,
    createLead,
    updateLeadStatus,
    updateLeadDetails,
    qualifyLead,
    fetchLeadQualifications,
    deleteLead,
    createCompanyProfile,
    deleteCompanyProfile,
    createCampaign,
    updateCampaign,
    deleteCampaign,
    updateOutreachEmail,
    toggleConversationRead,
    toggleConversationArchive,
    sendDemoInboxReply,
    createFollowUp,
    updateFollowUp,
    deleteFollowUp,
    updateSettingsSection,
    updateIcpProfile,
    startCompanyResearchJob,
    startLeadResearchJob,
    rerunResearchJob,
    deleteResearchReportById,
    startDiscoveryJob,
    loadDiscoveryJob,
    saveDiscoveredProspect,
    dismissDiscoveredProspect,
    deleteDiscoveryJobById,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within an AppStateProvider');
  }
  return ctx;
}
