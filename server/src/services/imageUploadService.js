import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export async function uploadBookCover(file) {
  if (!file) {
    return '';
  }

  if (
    !env.cloudinaryCloudName ||
    !env.cloudinaryApiKey ||
    !env.cloudinaryApiSecret
  ) {
    throw new AppError(
      503,
      'Image storage is not configured.',
      'IMAGE_STORAGE_NOT_CONFIGURED'
    );
  }

  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError(400, 'Cover image is empty.', 'INVALID_COVER_IMAGE');
  }

  return new Promise((resolve, reject) => {
    const rejectUpload = () =>
      reject(
        new AppError(
          502,
          'Unable to upload cover image. Please try again.',
          'IMAGE_UPLOAD_FAILED'
        )
      );

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'book-bridge/book-covers',
        resource_type: 'image',
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          return rejectUpload();
        }

        resolve(result.secure_url);
      }
    );

    uploadStream.on('error', rejectUpload);
    uploadStream.end(file.buffer);
  });
}
