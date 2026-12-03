import { AppError } from '../utils/AppError.js';

/**
 * Forward unmatched routes to the centralized error handler.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found.`, 404, 'ROUTE_NOT_FOUND'));
}
