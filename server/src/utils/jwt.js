import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
    }
  );
}

export function verifyAuthToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Authentication token is invalid or expired.', 401, 'UNAUTHORIZED');
  }
}
