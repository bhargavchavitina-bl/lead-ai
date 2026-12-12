import { getHealthStatus } from '../services/health.service.js';

/**
 * Respond with live backend and database operational status.
 */
export async function getHealth(_req, res) {
  const health = await getHealthStatus();
  const statusCode = health.database === 'connected' ? 200 : 503;

  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(statusCode).json({
    success: health.database === 'connected',
    data: health,
  });
}
