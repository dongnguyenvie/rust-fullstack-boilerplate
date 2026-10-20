import sharp from 'sharp';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { createTestingModule, uuid } from '@test/index';
import { LIKES_YOU_BLUR_WIDTH_PX } from '../matches.constants';
import { LikesBlurService } from './likes-blur.service';

describe('LikesBlurService', () => {
  let service: LikesBlurService;
  const s3 = {
    getObjectMetadata: jest.fn(),
    createPresignedDownloadUrl: jest.fn(async ({ key }: { key: string }) => ({ url: `https://s3/${key}` })),
    getObjectBytes: jest.fn(),
    putObject: jest.fn(),
  };
  const userId = uuid();
  const photo = { id: uuid(), storageKey: 'photos/original.jpg', bucket: 'photos' };

  beforeEach(async () => {
    const module = await createTestingModule([LikesBlurService], [{ token: S3Service, useValue: s3 }]);
    service = module.get(LikesBlurService);
  });

  it('MAT-27, MAT-44: makes a small blurred JPEG on first use, under a key that hides the photo id', async () => {
    s3.getObjectMetadata.mockResolvedValue(null);
    s3.getObjectBytes.mockResolvedValue(
      await sharp({ create: { width: 400, height: 500, channels: 3, background: '#c33' } })
        .jpeg()
        .toBuffer(),
    );
    const key = storageKeys.blur(userId, photo.id);

    expect(await service.previewUrl(userId, photo)).toBe(`https://s3/${key}`);
    expect(key).not.toContain(photo.id);
    expect(key.startsWith(`derived/${userId}/`)).toBe(true);
    expect(s3.getObjectBytes).toHaveBeenCalledWith(photo.storageKey, photo.bucket);
    const [putKey, body, type] = s3.putObject.mock.calls[0]!;
    expect([putKey, type]).toEqual([key, 'image/jpeg']);
    const meta = await sharp(body as Buffer).metadata();
    expect(meta.width).toBeLessThanOrEqual(64);
    expect(meta.width).toBe(LIKES_YOU_BLUR_WIDTH_PX);
  });

  it('MAT-44: reuses the cached blur in storage', async () => {
    s3.getObjectMetadata.mockResolvedValue({ size: 10 });
    expect(await service.previewUrl(userId, photo)).toBe(`https://s3/${storageKeys.blur(userId, photo.id)}`);
    expect(s3.getObjectBytes).not.toHaveBeenCalled();
    expect(s3.putObject).not.toHaveBeenCalled();
  });

  it('MAT-44: storage down gives a null image instead of failing the list', async () => {
    s3.getObjectMetadata.mockRejectedValue(new Error('s3 down'));
    expect(await service.previewUrl(userId, photo)).toBeNull();
  });
});
