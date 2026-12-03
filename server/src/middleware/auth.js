import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { AUTH_COOKIE_NAME } from '../utils/cookies.js';
import { verifyAuthToken } from '../utils/jwt.js';

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  workspaceName: true,
  timezone: true,
  dateFormat: true,
  settingsJson: true,
  createdAt: true,
  updatedAt: true,
};

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const payload = verifyAuthToken(token);
    if (!payload?.sub) {
      throw new AppError('Invalid authentication token.', 401, 'UNAUTHORIZED');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw new AppError('Authenticated user account not found.', 401, 'UNAUTHORIZED');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
