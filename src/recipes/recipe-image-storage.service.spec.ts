import { BadRequestException } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RecipeImageStorageService } from './recipe-image-storage.service';

describe('RecipeImageStorageService', () => {
  let directory: string;
  let originalStoragePath: string | undefined;
  let originalNodeEnvironment: string | undefined;

  beforeEach(async () => {
    originalStoragePath = process.env.RECIPE_IMAGE_STORAGE_PATH;
    originalNodeEnvironment = process.env.NODE_ENV;
    directory = await mkdtemp(join(tmpdir(), 'recipe-images-'));
    process.env.RECIPE_IMAGE_STORAGE_PATH = directory;
    process.env.NODE_ENV = 'test';
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
    if (originalStoragePath === undefined) {
      delete process.env.RECIPE_IMAGE_STORAGE_PATH;
    } else {
      process.env.RECIPE_IMAGE_STORAGE_PATH = originalStoragePath;
    }
    if (originalNodeEnvironment === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnvironment;
    }
  });

  it.each([
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0x00])],
    [
      'image/png',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
    ],
    ['image/webp', Buffer.from('RIFF0000WEBP', 'ascii')],
  ])(
    'stores and reads a signature-verified %s image',
    async (mimeType, buffer) => {
      const storage = new RecipeImageStorageService();
      const result = await storage.save({
        mimetype: mimeType,
        buffer,
      } as Express.Multer.File);

      await expect(storage.read(result.key)).resolves.toEqual(buffer);
      expect(result.mimeType).toBe(mimeType);
      await storage.remove(result.key);
      await expect(storage.read(result.key)).rejects.toThrow();
    },
  );

  it('rejects unsupported or mismatched image content', async () => {
    const storage = new RecipeImageStorageService();

    await expect(
      storage.save({
        mimetype: 'image/gif',
        buffer: Buffer.from('GIF89a'),
      } as Express.Multer.File),
    ).rejects.toThrow(
      new BadRequestException('Image must be a valid JPEG, PNG, or WebP file'),
    );
    await expect(
      storage.save({
        mimetype: 'image/png',
        buffer: Buffer.from('not an image'),
      } as Express.Multer.File),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unsafe storage keys', async () => {
    const storage = new RecipeImageStorageService();

    await expect(storage.read('../outside.png')).rejects.toThrow(
      'Invalid recipe image storage key',
    );
  });

  it('prevents development-only storage from being enabled in production', () => {
    process.env.NODE_ENV = 'production';

    expect(() => new RecipeImageStorageService()).toThrow(
      'Recipe image storage is development-only',
    );
  });
});
