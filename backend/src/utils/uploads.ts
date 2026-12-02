import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export const allowedImageTypes = Object.keys(imageExtensions);

export const uploadDirectory = path.resolve(process.cwd(), env.UPLOAD_DIR);

const cloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET,
);

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const uploadToCloudinary = (buffer: Buffer): Promise<string> =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'campuspulse',
        resource_type: 'image',
        transformation: [{ width: 1600, crop: 'limit', quality: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed'));
          return;
        }
        resolve(result.secure_url);
      },
    );

    stream.end(buffer);
  });

/**
 * Stores an uploaded image in Cloudinary when credentials are configured.
 * Otherwise it falls back to the local uploads directory so the feature works
 * out of the box during local development.
 */
export const storeImage = async (
  buffer: Buffer,
  mimeType: string,
): Promise<{ url: string; storage: 'cloudinary' | 'local' }> => {
  const extension = imageExtensions[mimeType];

  if (!extension) {
    throw ApiError.badRequest('Unsupported image type.');
  }

  if (cloudinaryConfigured) {
    try {
      const url = await uploadToCloudinary(buffer);
      return { url, storage: 'cloudinary' };
    } catch (error) {
      if (env.NODE_ENV !== 'test') {
        console.error('Cloudinary upload failed, falling back to local storage', error);
      }
    }
  }

  await mkdir(uploadDirectory, { recursive: true });
  const filename = `${randomUUID()}${extension}`;
  await writeFile(path.join(uploadDirectory, filename), buffer);

  return { url: `/uploads/${filename}`, storage: 'local' };
};
