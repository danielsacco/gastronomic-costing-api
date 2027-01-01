import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const imageTypes = {
  'image/jpeg': {
    extension: 'jpg',
    matches: (buffer: Buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  'image/png': {
    extension: 'png',
    matches: (buffer: Buffer) =>
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  'image/webp': {
    extension: 'webp',
    matches: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP',
  },
} as const;

@Injectable()
export class RecipeImageStorageService {
  private readonly directory: string;

  constructor() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Recipe image storage is development-only; configure production object storage before deployment',
      );
    }

    this.directory = resolve(
      process.env.RECIPE_IMAGE_STORAGE_PATH ?? '.local-data/recipe-images',
    );
  }

  async save(file: Express.Multer.File): Promise<{
    key: string;
    mimeType: keyof typeof imageTypes;
  }> {
    const imageType = imageTypes[file.mimetype as keyof typeof imageTypes];
    if (!imageType || !imageType.matches(file.buffer)) {
      throw new BadRequestException(
        'Image must be a valid JPEG, PNG, or WebP file',
      );
    }

    const key = `${randomUUID()}.${imageType.extension}`;
    await mkdir(this.directory, { recursive: true });
    await writeFile(join(this.directory, key), file.buffer, { flag: 'wx' });

    return { key, mimeType: file.mimetype as keyof typeof imageTypes };
  }

  async read(key: string): Promise<Buffer> {
    return readFile(join(this.directory, this.requireSafeKey(key)));
  }

  async remove(key: string): Promise<void> {
    await unlink(join(this.directory, this.requireSafeKey(key)));
  }

  private requireSafeKey(key: string): string {
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(key)) {
      throw new Error('Invalid recipe image storage key');
    }

    return key;
  }
}
