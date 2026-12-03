import {
  loginUser,
  registerUser,
  updateUserProfile,
} from '../services/auth.service.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookies.js';

export async function register(req, res) {
  const { user, token } = await registerUser(req.validated.body);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    data: { user },
  });
}

export async function login(req, res) {
  const { user, token } = await loginUser(req.validated.body);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    data: { user },
  });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully.' },
  });
}

export function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}

export async function updateProfile(req, res) {
  const user = await updateUserProfile(req.user.id, req.validated.body);
  res.status(200).json({
    success: true,
    data: { user },
  });
}
