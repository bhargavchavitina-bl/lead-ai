import { env } from './env.js';
import { AppError } from '../utils/AppError.js';

export const corsOptions = {
  origin(origin, callback) {
    if (!origin || env.frontendUrls.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new AppError(`Origin "${origin}" is not allowed by CORS policy.`, 403, 'CORS_FORBIDDEN')
    );
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
};
