import {
  listLeadQualifications,
  qualifyLeadById,
} from '../services/leads/leadQualification.service.js';
import {
  createLead,
  deleteLead,
  getLeadById,
  listLeads,
  optOutLeadById,
  updateLead,
} from '../services/leads.service.js';

export async function getLeads(req, res) {
  const result = await listLeads(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getLead(req, res) {
  const lead = await getLeadById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { lead } });
}

export async function postLead(req, res) {
  const lead = await createLead(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { lead } });
}

export async function putLead(req, res) {
  const lead = await updateLead(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { lead } });
}

export async function removeLead(req, res) {
  await deleteLead(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'Lead deleted.' } });
}

export async function postQualifyLead(req, res) {
  const result = await qualifyLeadById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: result });
}

export async function getLeadQualifications(req, res) {
  const result = await listLeadQualifications(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: result });
}

export async function postOptOutLead(req, res) {
  const result = await optOutLeadById(req.user.id, req.params.id, req.validated.body.reason);
  res.status(200).json({ success: true, data: result });
}
