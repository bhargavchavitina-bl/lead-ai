import {
  getOrchestrationStatus,
  orchestrateUserCycle,
} from '../jobs/phase7Scheduler.js';
import {
  approveFollowUp,
  createFollowUp,
  deleteFollowUp,
  listFollowUpExecutions,
  listFollowUps,
  processDueApprovedFollowUps,
  scheduleFollowUpsForUnrepliedLeads,
  sendApprovedFollowUp,
  updateFollowUp,
} from '../services/followups.service.js';

export async function getFollowUps(req, res) {
  const result = await listFollowUps(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getFollowUpExecutions(req, res) {
  const result = await listFollowUpExecutions(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function postFollowUp(req, res) {
  const followUp = await createFollowUp(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { followUp } });
}

export async function postScheduleUnreplied(req, res) {
  const result = await scheduleFollowUpsForUnrepliedLeads(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: result });
}

export async function postApproveFollowUp(req, res) {
  const followUp = await approveFollowUp(
    req.user.id,
    req.user.name,
    req.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: { followUp } });
}

export async function postSendFollowUp(req, res) {
  const result = await sendApprovedFollowUp(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: result });
}

export async function postProcessDueFollowUps(req, res) {
  const result = await processDueApprovedFollowUps(req.user.id);
  res.status(200).json({ success: true, data: result });
}

export async function getOrchestrateStatus(req, res) {
  const status = await getOrchestrationStatus(req.user.id);
  res.status(200).json({ success: true, data: status });
}

export async function postOrchestrateFollowUps(req, res) {
  const result = await orchestrateUserCycle(req.user.id, req.validated?.body || {});
  res.status(200).json({ success: true, data: result });
}

export async function putFollowUp(req, res) {
  const followUp = await updateFollowUp(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { followUp } });
}

export async function removeFollowUp(req, res) {
  await deleteFollowUp(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'Follow-up deleted.' } });
}
