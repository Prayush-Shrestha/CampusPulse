import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendError } from '../utils/response.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ZodError) {
    return sendError(
      res,
      'Validation failed',
      400,
      err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
      })),
    );
  }

  if (err instanceof ApiError) {
    return sendError(res, err.message, err.statusCode, err.errors);
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return sendError(res, 'Invalid JSON payload', 400);
  }

  if (env.NODE_ENV !== 'test') {
    console.error(`[${new Date().toISOString()}] Unhandled error`, err);
  }

  return sendError(
    res,
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Internal server error',
    500,
  );
};
