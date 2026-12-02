import multer from 'multer';
import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { allowedImageTypes } from '../utils/uploads.js';

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.includes(file.mimetype)) {
      callback(
        ApiError.badRequest(
          'Only JPEG, PNG, WEBP or GIF images can be uploaded.',
        ),
      );
      return;
    }

    callback(null, true);
  },
});

const singleImage = uploader.single('file');

export const imageUpload: RequestHandler = (req, res, next) => {
  singleImage(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(
          ApiError.badRequest(
            `Images must be ${env.MAX_FILE_SIZE_MB} MB or smaller.`,
          ),
        );
      }

      return next(ApiError.badRequest(error.message));
    }

    return next(error);
  });
};
