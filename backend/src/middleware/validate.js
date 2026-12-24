import { createHttpError } from './errorHandler.js';

/**
 * Validates req[source] against a Zod schema and assigns parsed data back.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(createHttpError(400, 'Validation failed', details));
    }
    req[source] = result.data;
    return next();
  };
}
