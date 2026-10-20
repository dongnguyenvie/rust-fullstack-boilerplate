import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FileFeatureType, PhotoErrorCode, PhotoModerationStatus } from '@repo/core';
import {
  buildPhoto,
  buildUser,
  createConfigFake,
  createEventsSpy,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
} from '@test/index';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { FilesService } from '@modules/files/files.service';
import { PHOTO_EVENTS } from './photos.events';
import { PhotosService } from './photos.service';

const USER = 'user-1';

function fileRow(o: Record<string, unknown> = {}) {
  return {
    id: 'file-1',
    key: 'files/user-1/profile_photo/a.jpg',
    bucket: 'test',
    contentType: 'image/jpeg',
    size: 200_000,
    featureType: FileFeatureType.PROFILE_PHOTO,
    ...o,
  };
}

describe('PhotosService', () => {
  let service: PhotosService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  let config: Record<string, unknown>;
  const files = {
    createPresignedUpload: jest.fn(),
    confirmUpload: jest.fn(),
    attach: jest.fn(),
    release: jest.fn(),
    getReadUrl: jest.fn(),
  };
  const s3 = { deleteObject: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    events = createEventsSpy();
    config = {};
    s3.deleteObject.mockResolvedValue(undefined);
    const module = await createTestingModule(
      [PhotosService],
      [
        { token: PrismaService, useValue: prisma },
        { token: FilesService, useValue: files },
        { token: ConfigService, useValue: createConfigFake(config) },
        { token: EventEmitter2, useValue: events },
        { token: S3Service, useValue: s3 },
      ],
    );
    service = module.get(PhotosService);
  });

  describe('createUpload', () => {
    it('refuses an unsupported type with PHOTO_INVALID (PRO-21)', async () => {
      await expect(
        service.createUpload(USER, { contentType: 'image/gif', sizeBytes: 1000 }),
      ).rejects.toMatchObject({
        code: PhotoErrorCode.PHOTO_INVALID,
      });
      expect(files.createPresignedUpload).not.toHaveBeenCalled();
    });

    it('refuses a file over 10 MB with PHOTO_INVALID (PRO-21)', async () => {
      await expect(
        service.createUpload(USER, { contentType: 'image/jpeg', sizeBytes: 10 * 1024 * 1024 + 1 }),
      ).rejects.toMatchObject({ code: PhotoErrorCode.PHOTO_INVALID });
    });

    it('refuses a 10th photo with PHOTOS_MAX (PRO-20)', async () => {
      prisma.photo.count.mockResolvedValue(9);
      await expect(
        service.createUpload(USER, { contentType: 'image/jpeg', sizeBytes: 1000 }),
      ).rejects.toMatchObject({
        code: PhotoErrorCode.PHOTOS_MAX,
      });
    });

    it('stages a private PROFILE_PHOTO upload and returns the upload id and URL (PRO-28, MOD-1)', async () => {
      prisma.photo.count.mockResolvedValue(2);
      const expiresAt = new Date();
      files.createPresignedUpload.mockResolvedValue({
        file: { id: 'file-1' },
        uploadUrl: 'https://s3.test/put',
        expiresAt,
      });
      await expect(
        service.createUpload(USER, { contentType: 'image/heic', sizeBytes: 1000 }),
      ).resolves.toEqual({
        uploadId: 'file-1',
        uploadUrl: 'https://s3.test/put',
        expiresAt,
      });
      expect(files.createPresignedUpload).toHaveBeenCalledWith(
        {
          filename: 'photo.heic',
          contentType: 'image/heic',
          fileSize: 1000,
          featureType: FileFeatureType.PROFILE_PHOTO,
          isPublic: false,
        },
        USER,
      );
    });
  });

  describe('confirmUpload', () => {
    const input = { uploadId: 'file-1', width: 1080, height: 1350 };

    it('refuses a shortest side under 320 px with PHOTO_INVALID (PRO-21)', async () => {
      await expect(service.confirmUpload(USER, { ...input, width: 319 })).rejects.toMatchObject({
        code: PhotoErrorCode.PHOTO_INVALID,
      });
    });

    it('returns the photo of an earlier confirm for the same upload (idempotent, PRO-28)', async () => {
      const photo = buildPhoto({ userId: USER, fileId: 'file-1' });
      prisma.photo.findFirst.mockResolvedValue(photo);
      await expect(service.confirmUpload(USER, input)).resolves.toMatchObject({ id: photo.id });
      expect(files.confirmUpload).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('refuses a file staged for another feature with PHOTO_INVALID', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(fileRow({ featureType: FileFeatureType.CHAT_PHOTO }));
      await expect(service.confirmUpload(USER, input)).rejects.toMatchObject({
        code: PhotoErrorCode.PHOTO_INVALID,
      });
    });

    it('re-checks PHOTOS_MAX under the member lock (PRO-20)', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(fileRow());
      prisma.photo.count.mockResolvedValue(9);
      await expect(service.confirmUpload(USER, input)).rejects.toMatchObject({
        code: PhotoErrorCode.PHOTOS_MAX,
      });
      expect(prisma.$executeRaw).toHaveBeenCalled();
      expect(prisma.photo.create).not.toHaveBeenCalled();
    });

    it('refuses a file that can no longer be claimed with FILE_UNAVAILABLE', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(fileRow());
      prisma.photo.count.mockResolvedValue(2);
      files.attach.mockResolvedValue(false);
      await expect(service.confirmUpload(USER, input)).rejects.toMatchObject({
        code: PhotoErrorCode.FILE_UNAVAILABLE,
      });
    });

    it('creates a PENDING photo at the end and emits photos.photoUploaded once (MOD-1, MOD-3)', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(fileRow());
      prisma.photo.count.mockResolvedValue(3);
      files.attach.mockResolvedValue(true);
      const created = buildPhoto({
        userId: USER,
        fileId: 'file-1',
        position: 3,
        moderationStatus: PhotoModerationStatus.PENDING,
      });
      prisma.photo.create.mockResolvedValue(created);

      await expect(service.confirmUpload(USER, input)).resolves.toMatchObject({
        id: created.id,
        moderationStatus: 'PENDING',
      });
      expect(prisma.photo.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: USER,
          fileId: 'file-1',
          position: 3,
          moderationStatus: PhotoModerationStatus.PENDING,
        }),
      });
      expect(prisma.photo.updateMany).not.toHaveBeenCalled();
      expect(events.named(PHOTO_EVENTS.uploaded)).toEqual([
        {
          event: PHOTO_EVENTS.uploaded,
          payload: {
            photoId: created.id,
            userId: USER,
            fileId: created.fileId,
            storageKey: created.storageKey,
            bucket: created.bucket,
            moderationStatus: PhotoModerationStatus.PENDING,
          },
        },
      ]);
    });

    it('inserts at the asked position and shifts later photos down (PRO-22)', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(fileRow());
      prisma.photo.count.mockResolvedValue(3);
      files.attach.mockResolvedValue(true);
      prisma.photo.create.mockResolvedValue(buildPhoto({ position: 1 }));

      await service.confirmUpload(USER, { ...input, position: 1 });
      expect(prisma.photo.updateMany).toHaveBeenCalledWith({
        where: { userId: USER, deletedAt: null, position: { gte: 1 } },
        data: { position: { increment: 1 } },
      });
      expect(prisma.photo.create).toHaveBeenCalledWith({ data: expect.objectContaining({ position: 1 }) });
    });

    it('clamps a too-large position to the end so positions stay contiguous (PRO-22)', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(fileRow());
      prisma.photo.count.mockResolvedValue(2);
      files.attach.mockResolvedValue(true);
      prisma.photo.create.mockResolvedValue(buildPhoto({ position: 2 }));

      await service.confirmUpload(USER, { ...input, position: 8 });
      expect(prisma.photo.create).toHaveBeenCalledWith({ data: expect.objectContaining({ position: 2 }) });
    });

    it('does not emit again when a concurrent confirm created the photo first', async () => {
      const photo = buildPhoto({ userId: USER, fileId: 'file-1' });
      prisma.photo.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(photo);
      files.confirmUpload.mockResolvedValue(fileRow());
      await expect(service.confirmUpload(USER, input)).resolves.toMatchObject({ id: photo.id });
      expect(prisma.photo.create).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });
  });

  describe('reorder', () => {
    const ids = ['p1', 'p2', 'p3'];
    beforeEach(() => {
      prisma.photo.findMany.mockResolvedValueOnce(ids.map((id) => ({ id })) as never);
    });

    it.each([
      ['a missing id', ['p1', 'p2']],
      ['a repeated id', ['p1', 'p1', 'p2']],
      ['a foreign id', ['p1', 'p2', 'other']],
    ])('refuses %s with INVALID_ORDER (PRO-22)', async (_label, order) => {
      await expect(service.reorder(USER, order)).rejects.toMatchObject({
        code: PhotoErrorCode.INVALID_ORDER,
      });
      expect(prisma.photo.update).not.toHaveBeenCalled();
    });

    it('writes positions 0..n-1 in the given order and returns the new list (PRO-22)', async () => {
      const rows = ['p3', 'p1', 'p2'].map((id, position) => buildPhoto({ id, userId: USER, position }));
      prisma.photo.findMany.mockResolvedValueOnce(rows);
      const result = await service.reorder(USER, ['p3', 'p1', 'p2']);
      expect(prisma.photo.update.mock.calls.map(([arg]) => arg)).toEqual([
        { where: { id: 'p3' }, data: { position: 0 } },
        { where: { id: 'p1' }, data: { position: 1 } },
        { where: { id: 'p2' }, data: { position: 2 } },
      ]);
      expect(result.map((p) => p.id)).toEqual(['p3', 'p1', 'p2']);
    });
  });

  describe('delete', () => {
    const photo = buildPhoto({
      id: 'p1',
      userId: USER,
      fileId: 'file-1',
      moderationStatus: PhotoModerationStatus.APPROVED,
    });

    it('refuses a photo that is not the member’s with NOT_FOUND', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      await expect(service.delete(USER, 'p1')).rejects.toMatchObject({ code: PhotoErrorCode.NOT_FOUND });
      expect(s3.deleteObject).not.toHaveBeenCalled();
    });

    it('refuses to go below 2 non-rejected photos once onboarded with PHOTOS_MIN (PRO-23)', async () => {
      prisma.photo.findFirst.mockResolvedValue(photo);
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: USER }));
      prisma.photo.count.mockResolvedValue(2);
      await expect(service.delete(USER, 'p1')).rejects.toMatchObject({ code: PhotoErrorCode.PHOTOS_MIN });
      expect(prisma.photo.update).not.toHaveBeenCalled();
    });

    it('allows any delete during onboarding (PRO-23)', async () => {
      prisma.photo.findFirst.mockResolvedValue(photo);
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: USER, onboardingCompletedAt: null }));
      prisma.photo.findMany.mockResolvedValue([]);
      await expect(service.delete(USER, 'p1')).resolves.toBe(true);
      expect(prisma.photo.count).not.toHaveBeenCalled();
    });

    it('always allows deleting a rejected photo (PRO-23, PRO-29)', async () => {
      prisma.photo.findFirst.mockResolvedValue({
        ...photo,
        moderationStatus: PhotoModerationStatus.REJECTED,
      });
      prisma.photo.findMany.mockResolvedValue([]);
      await expect(service.delete(USER, 'p1')).resolves.toBe(true);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('soft-deletes, compacts positions, releases the file and removes the blur copy (PRO-23, MAT-27)', async () => {
      prisma.photo.findFirst.mockResolvedValue(photo);
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: USER }));
      prisma.photo.count.mockResolvedValue(3);
      prisma.photo.findMany.mockResolvedValue([
        { id: 'p2', position: 1 },
        { id: 'p3', position: 2 },
      ] as never);

      await expect(service.delete(USER, 'p1')).resolves.toBe(true);
      expect(prisma.photo.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { deletedAt: expect.any(Date) },
      });
      expect(prisma.photo.update).toHaveBeenCalledWith({ where: { id: 'p2' }, data: { position: 0 } });
      expect(prisma.photo.update).toHaveBeenCalledWith({ where: { id: 'p3' }, data: { position: 1 } });
      expect(files.release).toHaveBeenCalledWith('file-1', prisma);
      expect(s3.deleteObject).toHaveBeenCalledWith(storageKeys.blur(USER, 'p1'));
    });

    it('still succeeds when the blur copy cannot be deleted (MAT-27)', async () => {
      prisma.photo.findFirst.mockResolvedValue({
        ...photo,
        moderationStatus: PhotoModerationStatus.REJECTED,
      });
      prisma.photo.findMany.mockResolvedValue([]);
      s3.deleteObject.mockRejectedValue(new Error('s3 down'));
      await expect(service.delete(USER, 'p1')).resolves.toBe(true);
    });
  });

  describe('removeRejected', () => {
    it('takes a still-rejected photo off the profile, releases its file and deletes the blur (MOD-7)', async () => {
      const photo = buildPhoto({
        id: 'p1',
        userId: USER,
        fileId: 'file-1',
        moderationStatus: PhotoModerationStatus.REJECTED,
      });
      prisma.photo.findFirst.mockResolvedValue(photo);
      prisma.photo.updateMany.mockResolvedValue({ count: 1 });
      prisma.photo.findMany.mockResolvedValue([]);

      await expect(service.removeRejected('p1')).resolves.toBe(true);
      expect(prisma.photo.findFirst).toHaveBeenCalledWith({
        where: { id: 'p1', deletedAt: null, moderationStatus: PhotoModerationStatus.REJECTED },
      });
      expect(files.release).toHaveBeenCalledWith('file-1', prisma);
      expect(s3.deleteObject).toHaveBeenCalledWith(storageKeys.blur(USER, 'p1'));
    });

    it('returns false when the owner already deleted it (MOD-7)', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      await expect(service.removeRejected('p1')).resolves.toBe(false);
      expect(files.release).not.toHaveBeenCalled();
      expect(s3.deleteObject).not.toHaveBeenCalled();
    });

    it('returns false when a concurrent delete won the update', async () => {
      prisma.photo.findFirst.mockResolvedValue(
        buildPhoto({ moderationStatus: PhotoModerationStatus.REJECTED }),
      );
      prisma.photo.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.removeRejected('p1')).resolves.toBe(false);
      expect(files.release).not.toHaveBeenCalled();
      expect(s3.deleteObject).not.toHaveBeenCalled();
    });
  });

  describe('myPhotos / visiblePhotos', () => {
    it('gives the owner every status in position order (PRO-25)', async () => {
      prisma.photo.findMany.mockResolvedValue([
        buildPhoto({ moderationStatus: PhotoModerationStatus.PENDING }),
      ]);
      const result = await service.myPhotos(USER);
      expect(result[0]?.moderationStatus).toBe(PhotoModerationStatus.PENDING);
      expect(prisma.photo.findMany).toHaveBeenCalledWith({
        where: { userId: USER, deletedAt: null },
        orderBy: { position: 'asc' },
      });
    });

    it('shows other members only APPROVED photos, grouped per user (PRO-25, MOD-2)', async () => {
      prisma.photo.findMany.mockResolvedValue([
        buildPhoto({ id: 'a1', userId: 'a', position: 0 }),
        buildPhoto({ id: 'a2', userId: 'a', position: 1 }),
        buildPhoto({ id: 'b1', userId: 'b', position: 0 }),
      ]);
      const result = await service.visiblePhotos(['a', 'b', 'c']);
      expect(prisma.photo.findMany).toHaveBeenCalledWith({
        where: {
          userId: { in: ['a', 'b', 'c'] },
          deletedAt: null,
          moderationStatus: PhotoModerationStatus.APPROVED,
        },
        orderBy: [{ userId: 'asc' }, { position: 'asc' }],
      });
      expect(result.get('a')?.map((p) => p.id)).toEqual(['a1', 'a2']);
      expect(result.get('b')?.map((p) => p.id)).toEqual(['b1']);
      expect(result.has('c')).toBe(false);
    });

    it('makes no query for an empty id list', async () => {
      expect((await service.visiblePhotos([])).size).toBe(0);
      expect(prisma.photo.findMany).not.toHaveBeenCalled();
    });
  });

  describe('url', () => {
    it('signs a short-lived GET URL without a CDN (PRO-39)', async () => {
      files.getReadUrl.mockResolvedValue('https://s3.test/signed');
      await expect(service.url({ storageKey: 'files/u/a.jpg', bucket: 'b' })).resolves.toBe(
        'https://s3.test/signed',
      );
      expect(files.getReadUrl).toHaveBeenCalledWith('files/u/a.jpg', 'b');
    });

    it('builds the CDN URL with each key segment encoded when PHOTO_CDN_URL is set (PRO-39)', async () => {
      config['storage.photoCdnUrl'] = 'https://cdn.test/';
      await expect(service.url({ storageKey: 'files/u 1/a.jpg', bucket: 'b' })).resolves.toBe(
        'https://cdn.test/files/u%201/a.jpg',
      );
      expect(files.getReadUrl).not.toHaveBeenCalled();
    });
  });
});
