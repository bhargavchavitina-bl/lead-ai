import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Centralized Express error handler returning uniform JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected error occurred.';

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body contains invalid JSON.';
  } else if (err?.code === 'P2002') {
    statusCode = 409;
    code = 'CONFLICT';
    message = 'A record with that unique value already exists.';
  } else if (err?.code === 'P2025') {
    statusCode = 404;
    code = 'NOT_FOUND';
    message = 'Requested record was not found.';
  } else if (err?.code === 'P2003') {
    statusCode = 400;
    code = 'INVALID_REFERENCE';
    message = 'Referenced record does not exist.';
  } else if (err?.code && String(err.code).startsWith('P')) {
    statusCode = 500;
    code = 'DATABASE_ERROR';
    message = 'Database operation failed.';
  }

  logger.error('Request failed', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    code,
    message,
  });

  const payload = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (err.details !== undefined) {
    payload.error.details = err.details;
  }

  if (env.isDevelopment && statusCode >= 500 && err.stack) {
    payload.error.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
