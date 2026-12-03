import { AppError } from '../utils/AppError.js';

/**
 * Validate request body, query, and/or params against Zod schemas.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      req.validated = {};

      if (schemas.params) {
        req.validated.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.validated.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.validated.body = schemas.body.parse(req.body);
      }

      next();
    } catch (err) {
      if (err?.name === 'ZodError') {
        const issues = err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }));
        return next(
          new AppError(issues[0]?.message || 'Validation failed.', 400, 'VALIDATION_ERROR', issues)
        );
      }
      return next(err);
    }
  };
}
