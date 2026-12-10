import { apiRequest } from './apiClient.js';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const dashboardService = {
  async getOverview() {
    const res = await apiRequest('/api/dashboard/overview');
    return res.data;
  },
};

export const companiesService = {
  async list(params) {
    const res = await apiRequest(`/api/companies${buildQuery(params)}`);
    return res.data;
  },
  async create(payload) {
    const res = await apiRequest('/api/companies', { method: 'POST', body: payload });
    return res.data.company;
  },
  async update(id, payload) {
    const res = await apiRequest(`/api/companies/${id}`, { method: 'PUT', body: payload });
    return res.data.company;
  },
  async remove(id) {
    return apiRequest(`/api/companies/${id}`, { method: 'DELETE' });
  },
};

export const leadsService = {
  async list(params) {
    const res = await apiRequest(`/api/leads${buildQuery(params)}`);
    return res.data;
  },
  async getById(id) {
    const res = await apiRequest(`/api/leads/${id}`);
    return res.data.lead;
  },
  async create(payload) {
    const res = await apiRequest('/api/leads', { method: 'POST', body: payload });
    return res.data.lead;
  },
  async update(id, payload) {
    const res = await apiRequest(`/api/leads/${id}`, { method: 'PUT', body: payload });
    return res.data.lead;
  },
  async remove(id) {
    return apiRequest(`/api/leads/${id}`, { method: 'DELETE' });
  },
  async qualify(id) {
    const res = await apiRequest(`/api/leads/${id}/qualify`, { method: 'POST', body: {} });
    return res.data;
  },
  async listQualifications(id) {
    const res = await apiRequest(`/api/leads/${id}/qualifications`);
    return res.data.items;
  },
  async optOut(id, reason) {
    const res = await apiRequest(`/api/leads/${id}/opt-out`, {
      method: 'POST',
      body: { reason },
    });
    return res.data;
  },
};

export const campaignsService = {
  async list(params) {
    const res = await apiRequest(`/api/campaigns${buildQuery(params)}`);
    return res.data.items;
  },
  async create(payload) {
    const res = await apiRequest('/api/campaigns', { method: 'POST', body: payload });
    return res.data.campaign;
  },
  async update(id, payload) {
    const res = await apiRequest(`/api/campaigns/${id}`, { method: 'PUT', body: payload });
    return res.data.campaign;
  },
  async attachLeads(id, leadIds) {
    const res = await apiRequest(`/api/campaigns/${id}/leads`, {
      method: 'POST',
      body: { leadIds },
    });
    return res.data;
  },
  async generateEmails(id, payload = {}) {
    const res = await apiRequest(`/api/campaigns/${id}/generate-emails`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async remove(id) {
    return apiRequest(`/api/campaigns/${id}`, { method: 'DELETE' });
  },
};

export const outreachService = {
  async list(params) {
    const res = await apiRequest(`/api/outreach${buildQuery(params)}`);
    return res.data.items;
  },
  async create(payload) {
    const res = await apiRequest('/api/outreach', { method: 'POST', body: payload });
    return res.data.outreach;
  },
  async generate(payload) {
    const res = await apiRequest('/api/outreach/generate', { method: 'POST', body: payload });
    return res.data.outreach;
  },
  async update(id, payload) {
    const res = await apiRequest(`/api/outreach/${id}`, { method: 'PUT', body: payload });
    return res.data.outreach;
  },
  async approve(id, payload = {}) {
    const res = await apiRequest(`/api/outreach/${id}/approve`, {
      method: 'POST',
      body: payload,
    });
    return res.data.outreach;
  },
  async reject(id, reason = null) {
    const res = await apiRequest(`/api/outreach/${id}/reject`, {
      method: 'POST',
      body: { reason },
    });
    return res.data.outreach;
  },
  async send(id) {
    const res = await apiRequest(`/api/outreach/${id}/send`, { method: 'POST', body: {} });
    return res.data.outreach;
  },
};

export const followUpsService = {
  async list(params) {
    const res = await apiRequest(`/api/follow-ups${buildQuery(params)}`);
    return res.data.items;
  },
  async listExecutions(params = {}) {
    const res = await apiRequest(`/api/follow-ups/executions${buildQuery(params)}`);
    return res.data.items;
  },
  async create(payload) {
    const res = await apiRequest('/api/follow-ups', { method: 'POST', body: payload });
    return res.data.followUp;
  },
  async scheduleUnreplied(payload = {}) {
    const res = await apiRequest('/api/follow-ups/schedule-unreplied', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async approve(id, payload = {}) {
    const res = await apiRequest(`/api/follow-ups/${id}/approve`, {
      method: 'POST',
      body: payload,
    });
    return res.data.followUp;
  },
  async send(id) {
    const res = await apiRequest(`/api/follow-ups/${id}/send`, { method: 'POST', body: {} });
    return res.data;
  },
  async processDue() {
    const res = await apiRequest('/api/follow-ups/process-due', { method: 'POST', body: {} });
    return res.data;
  },
  async getOrchestrationStatus() {
    const res = await apiRequest('/api/follow-ups/orchestration-status');
    return res.data;
  },
  async orchestrate(payload = {}) {
    const res = await apiRequest('/api/follow-ups/orchestrate', { method: 'POST', body: payload });
    return res.data;
  },
  async update(id, payload) {
    const res = await apiRequest(`/api/follow-ups/${id}`, { method: 'PUT', body: payload });
    return res.data.followUp;
  },
  async remove(id) {
    return apiRequest(`/api/follow-ups/${id}`, { method: 'DELETE' });
  },
};

export const conversationsService = {
  async list(params) {
    const res = await apiRequest(`/api/conversations${buildQuery(params)}`);
    return res.data.items;
  },
  async update(id, payload) {
    const res = await apiRequest(`/api/conversations/${id}`, { method: 'PATCH', body: payload });
    return res.data.conversation;
  },
  async sendMessage(id, payload) {
    const res = await apiRequest(`/api/conversations/${id}/messages`, {
      method: 'POST',
      body: payload,
    });
    return res.data.message;
  },
  async ingestReply(payload) {
    const res = await apiRequest('/api/conversations/ingest', { method: 'POST', body: payload });
    return res.data;
  },
  async classify(id) {
    const res = await apiRequest(`/api/conversations/${id}/classify`, {
      method: 'POST',
      body: {},
    });
    return res.data.conversation;
  },
  async syncGmail() {
    const res = await apiRequest('/api/conversations/sync-gmail', { method: 'POST', body: {} });
    return res.data;
  },
  async draftReply(id, payload) {
    const res = await apiRequest(`/api/conversations/${id}/draft-reply`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async rescheduleFollowUp(id, payload = {}) {
    const res = await apiRequest(`/api/conversations/${id}/reschedule-followup`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
};

export const gmailService = {
  async getStatus(verify = false) {
    const res = await apiRequest(`/api/gmail/status${verify ? '?verify=true' : ''}`);
    return res.data;
  },
  async getAuthUrl(returnTo) {
    const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
    const res = await apiRequest(`/api/gmail/auth-url${query}`);
    return res.data;
  },
  async verify() {
    const res = await apiRequest('/api/gmail/verify', { method: 'POST', body: {} });
    return res.data;
  },
  async disconnect() {
    const res = await apiRequest('/api/gmail/disconnect', { method: 'POST', body: {} });
    return res.data;
  },
};

export const activityService = {
  async list(params) {
    const res = await apiRequest(`/api/activity${buildQuery(params)}`);
    return res.data;
  },
};

export const agentService = {
  async getConfig() {
    const res = await apiRequest('/api/agent/config');
    return res.data.config;
  },
  async updateConfig(payload) {
    const res = await apiRequest('/api/agent/config', { method: 'PUT', body: payload });
    return res.data.config;
  },
  async lifecycle(action) {
    const res = await apiRequest('/api/agent/lifecycle', {
      method: 'POST',
      body: { action },
    });
    return res.data.config;
  },
  async getMonitor() {
    const res = await apiRequest('/api/agent/monitor');
    return res.data;
  },
  async getUsage() {
    const res = await apiRequest('/api/agent/usage');
    return res.data.usageSummary;
  },
  async triggerRun(payload = {}) {
    const res = await apiRequest('/api/agent/runs', { method: 'POST', body: payload });
    return res.data;
  },
  async listRuns(params = {}) {
    const res = await apiRequest(`/api/agent/runs${buildQuery(params)}`);
    return res.data.items;
  },
  async getRun(runId) {
    const res = await apiRequest(`/api/agent/runs/${runId}`);
    return res.data.run;
  },
  async cancelRun(runId) {
    const res = await apiRequest(`/api/agent/runs/${runId}/cancel`, { method: 'POST', body: {} });
    return res.data.run;
  },
  async listTasks(params = {}) {
    const res = await apiRequest(`/api/agent/tasks${buildQuery(params)}`);
    return res.data.items;
  },
  async retryTask(taskId) {
    const res = await apiRequest(`/api/agent/tasks/${taskId}/retry`, { method: 'POST', body: {} });
    return res.data;
  },
};

export const icpService = {
  async get() {
    const res = await apiRequest('/api/icp');
    return res.data.profile;
  },
  async update(payload) {
    const res = await apiRequest('/api/icp', { method: 'PUT', body: payload });
    return res.data.profile;
  },
};

export const researchService = {
  async startForCompany(companyId, body = {}) {
    const res = await apiRequest(`/api/research/company/${companyId}`, {
      method: 'POST',
      body,
    });
    return res.data;
  },
  async startForLead(leadId, body = {}) {
    const res = await apiRequest(`/api/research/lead/${leadId}`, {
      method: 'POST',
      body,
    });
    return res.data;
  },
  async getJobStatus(reportId) {
    const res = await apiRequest(`/api/research/jobs/${reportId}/status`);
    return res.data;
  },
  async getLatestForCompany(companyId) {
    const res = await apiRequest(`/api/research/company/${companyId}/latest`);
    return res.data.report;
  },
  async getLatestForLead(leadId) {
    const res = await apiRequest(`/api/research/lead/${leadId}/latest`);
    return res.data.report;
  },
  async listReports(params) {
    const res = await apiRequest(`/api/research/reports${buildQuery(params)}`);
    return res.data;
  },
  async getReportById(id) {
    const res = await apiRequest(`/api/research/reports/${id}`);
    return res.data.report;
  },
  async rerun(id) {
    const res = await apiRequest(`/api/research/reports/${id}/rerun`, {
      method: 'POST',
      body: {},
    });
    return res.data;
  },
  async remove(id) {
    return apiRequest(`/api/research/reports/${id}`, { method: 'DELETE' });
  },
};

export const discoveryService = {
  async startJob(payload) {
    const res = await apiRequest('/api/discovery/jobs', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async listJobs(params) {
    const res = await apiRequest(`/api/discovery/jobs${buildQuery(params)}`);
    return res.data;
  },
  async getJob(id) {
    const res = await apiRequest(`/api/discovery/jobs/${id}`);
    return res.data.job;
  },
  async deleteJob(id) {
    return apiRequest(`/api/discovery/jobs/${id}`, { method: 'DELETE' });
  },
  async saveProspect(prospectId, payload = {}) {
    const res = await apiRequest(`/api/discovery/prospects/${prospectId}/save`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async dismissProspect(prospectId) {
    const res = await apiRequest(`/api/discovery/prospects/${prospectId}/dismiss`, {
      method: 'PATCH',
    });
    return res.data.prospect;
  },
};
