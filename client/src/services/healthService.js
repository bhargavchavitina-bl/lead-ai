import { apiRequest } from './apiClient.js';

/**
 * Query GET /api/health and verify the payload structure.
 */
export async function fetchHealthStatus({ signal } = {}) {
  const payload = await apiRequest('/api/health', { signal, timeoutMs: 25000 });

  if (!payload?.success || payload?.data?.status !== 'ok') {
    throw new Error('Health endpoint returned an unexpected payload.');
  }

  return payload.data;
}
