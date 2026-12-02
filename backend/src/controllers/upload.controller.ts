import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { ApiError } from '../utils/ApiError.js';
import { storeImage } from '../utils/uploads.js';

export const uploadImageController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('Choose an image file to upload.');
  }

  const stored = await storeImage(req.file.buffer, req.file.mimetype);
  const url = stored.url.startsWith('/')
    ? `${req.protocol}://${req.get('host') ?? 'localhost:5000'}${stored.url}`
    : stored.url;

  return sendSuccess(
    res,
    {
      url,
      storage: stored.storage,
      originalName: req.file.originalname,
      size: req.file.size,
    },
    'Image uploaded',
    201,
  );
});
