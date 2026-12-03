import { apiRequest } from './apiClient.js';

export async function register(payload) {
  const res = await apiRequest('/api/auth/register', { method: 'POST', body: payload });
  return res.data.user;
}

export async function login(payload) {
  const res = await apiRequest('/api/auth/login', { method: 'POST', body: payload });
  return res.data.user;
}

export async function logout() {
  return apiRequest('/api/auth/logout', { method: 'POST' });
}

export async function getCurrentUser(options = {}) {
  const res = await apiRequest('/api/auth/me', options);
  return res.data.user;
}

export async function updateProfile(payload) {
  const res = await apiRequest('/api/auth/profile', { method: 'PUT', body: payload });
  return res.data.user;
}
