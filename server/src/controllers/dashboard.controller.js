import { getDashboardOverview } from '../services/dashboard.service.js';

export async function getOverview(req, res) {
  const overview = await getDashboardOverview(req.user.id);
  res.status(200).json({
    success: true,
    data: overview,
  });
}
