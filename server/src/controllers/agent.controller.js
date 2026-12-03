import {
  getOrCreateAgentConfig,
  updateAgentConfig,
} from '../services/agent.service.js';

export async function getAgentConfig(req, res) {
  const config = await getOrCreateAgentConfig(req.user.id);
  res.status(200).json({ success: true, data: { config } });
}

export async function putAgentConfig(req, res) {
  const config = await updateAgentConfig(req.user.id, req.validated.body);
  res.status(200).json({ success: true, data: { config } });
}
