import { listActivityLogs } from '../services/activity.service.js';

export async function getActivity(req, res) {
  const result = await listActivityLogs(req.user.id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
}
