import { env } from './env.js';
import { AppError } from '../utils/AppError.js';

const VERCEL_PROJECT_ORIGIN_REGEX = /^https:\/\/lead-ai(?:-[a-z0-9-]+)?\.vercel\.app$/i;

export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = String(origin).trim().replace(/\/+$/, '');
  return env.frontendUrls.includes(normalized) || VERCEL_PROJECT_ORIGIN_REGEX.test(normalized);
}

export const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }

    return callback(
      new AppError(`Origin "${origin}" is not allowed by CORS policy.`, 403, 'CORS_FORBIDDEN')
    );
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 204,
};
