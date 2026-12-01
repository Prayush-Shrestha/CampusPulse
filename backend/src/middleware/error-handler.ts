import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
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

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      return sendError(res, 'The requested record was not found', 404);
    }

    if (err.code === 'P2002') {
      return sendError(res, 'A record with these details already exists', 409);
    }

    if (err.code === 'P2003') {
      return sendError(
        res,
        'This record is still referenced by other data and cannot be removed',
        409,
      );
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return sendError(res, 'The request contains invalid data', 400);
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
