import {
  approveOutreach,
  createOutreach,
  generateOutreachDraft,
  getOutreachById,
  listOutreach,
  rejectOutreach,
  sendOutreachById,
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

export async function postGenerateOutreach(req, res) {
  const outreach = await generateOutreachDraft(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { outreach } });
}

export async function putOutreach(req, res) {
  const outreach = await updateOutreach(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { outreach } });
}

export async function postApproveOutreach(req, res) {
  const outreach = await approveOutreach(
    req.user.id,
    req.user.name,
    req.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: { outreach } });
}

export async function postRejectOutreach(req, res) {
  const outreach = await rejectOutreach(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { outreach } });
}

export async function postSendOutreach(req, res) {
  const outreach = await sendOutreachById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { outreach } });
}
