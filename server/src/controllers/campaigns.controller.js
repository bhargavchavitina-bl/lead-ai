import {
  createCampaign,
  deleteCampaign,
  getCampaignById,
  listCampaigns,
  updateCampaign,
} from '../services/campaigns.service.js';

export async function getCampaigns(req, res) {
  const result = await listCampaigns(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getCampaign(req, res) {
  const campaign = await getCampaignById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { campaign } });
}

export async function postCampaign(req, res) {
  const campaign = await createCampaign(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { campaign } });
}

export async function putCampaign(req, res) {
  const campaign = await updateCampaign(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { campaign } });
}

export async function removeCampaign(req, res) {
  await deleteCampaign(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'Campaign deleted.' } });
}
