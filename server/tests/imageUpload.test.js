import test from 'node:test';
import assert from 'node:assert/strict';

delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;

const { uploadBookCover } = await import('../src/services/imageUploadService.js');
const { env } = await import('../src/config/env.js');

test('returns an empty URL when no cover is provided', async () => {
  assert.equal(await uploadBookCover(null), '');
});

test('reports missing Cloudinary configuration instead of storing a local URL', async () => {
  const cloudinaryConfig = [
    env.cloudinaryCloudName,
    env.cloudinaryApiKey,
    env.cloudinaryApiSecret,
  ];

  Object.assign(env, {
    cloudinaryCloudName: '',
    cloudinaryApiKey: '',
    cloudinaryApiSecret: '',
  });

  try {
    await assert.rejects(
      uploadBookCover({ buffer: Buffer.from('image data') }),
      (error) =>
        error.code === 'IMAGE_STORAGE_NOT_CONFIGURED' &&
        error.statusCode === 503
    );
  } finally {
    [env.cloudinaryCloudName, env.cloudinaryApiKey, env.cloudinaryApiSecret] =
      cloudinaryConfig;
  }
});
