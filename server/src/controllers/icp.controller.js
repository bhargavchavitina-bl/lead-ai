import { getOrCreateDefaultIcp, updateDefaultIcp } from '../services/research/icp.service.js';

export async function getIcpProfile(req, res) {
  const profile = await getOrCreateDefaultIcp(req.user.id);
  res.status(200).json({ success: true, data: { profile } });
}

export async function putIcpProfile(req, res) {
  const profile = await updateDefaultIcp(req.user.id, req.validated.body);
  res.status(200).json({ success: true, data: { profile } });
}
