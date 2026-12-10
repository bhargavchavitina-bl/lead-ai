import {
  getAgentConfigWithUsage,
  transitionAgentLifecycle,
  updateAgentConfig,
} from '../services/agent.service.js';
import {
  cancelAgentRunById,
  getAgentMonitorSnapshot,
  getAgentRunById,
  listAgentRuns,
  listAgentTasks,
  retryAgentTaskById,
  triggerAgentRun,
} from '../services/agent/agentOrchestrator.service.js';

export async function getAgentConfig(req, res) {
  const data = await getAgentConfigWithUsage(req.user.id);
  res.status(200).json({ success: true, data });
}

export async function putAgentConfig(req, res) {
  await updateAgentConfig(req.user.id, req.validated.body);
  const data = await getAgentConfigWithUsage(req.user.id);
  res.status(200).json({ success: true, data });
}

export async function postAgentLifecycle(req, res) {
  const config = await transitionAgentLifecycle(req.user.id, req.validated.body.action);
  res.status(200).json({ success: true, data: { config } });
}

export async function getAgentMonitor(req, res) {
  const monitor = await getAgentMonitorSnapshot(req.user.id);
  res.status(200).json({ success: true, data: monitor });
}

export async function getAgentUsage(req, res) {
  const { usageSummary } = await getAgentConfigWithUsage(req.user.id);
  res.status(200).json({ success: true, data: { usageSummary } });
}

export async function postAgentRun(req, res) {
  const body = req.validated.body || {};
  const result = await triggerAgentRun(req.user.id, {
    ...body,
    triggerType: body.campaignId ? 'CAMPAIGN' : 'MANUAL',
  });
  res.status(201).json({ success: true, data: result });
}

export async function getAgentRuns(req, res) {
  const result = await listAgentRuns(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getAgentRun(req, res) {
  const run = await getAgentRunById(req.user.id, req.params.runId);
  res.status(200).json({ success: true, data: { run } });
}

export async function postCancelAgentRun(req, res) {
  const run = await cancelAgentRunById(req.user.id, req.params.runId);
  res.status(200).json({ success: true, data: { run } });
}

export async function getAgentTasks(req, res) {
  const result = await listAgentTasks(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function postRetryAgentTask(req, res) {
  const result = await retryAgentTaskById(req.user.id, req.params.taskId);
  res.status(200).json({ success: true, data: result });
}
