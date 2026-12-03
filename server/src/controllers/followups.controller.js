import {
  createFollowUp,
  deleteFollowUp,
  listFollowUps,
  updateFollowUp,
} from '../services/followups.service.js';

export async function getFollowUps(req, res) {
  const result = await listFollowUps(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function postFollowUp(req, res) {
  const followUp = await createFollowUp(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { followUp } });
}

export async function putFollowUp(req, res) {
  const followUp = await updateFollowUp(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { followUp } });
}

export async function removeFollowUp(req, res) {
  await deleteFollowUp(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'Follow-up deleted.' } });
}
