import {
  createOutreach,
  getOutreachById,
  listOutreach,
  updateOutreach,
} from '../services/outreach.service.js';

export async function getOutreachList(req, res) {
  const result = await listOutreach(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getOutreach(req, res) {
  const outreach = await getOutreachById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { outreach } });
}

export async function postOutreach(req, res) {
  const outreach = await createOutreach(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { outreach } });
}

export async function putOutreach(req, res) {
  const outreach = await updateOutreach(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { outreach } });
}
