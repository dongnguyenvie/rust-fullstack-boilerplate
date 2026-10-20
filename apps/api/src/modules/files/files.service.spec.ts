import { FileErrorCode, FileFeatureType, FileStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import {
  buildFile,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { FilesService } from './files.service';

const MB = 1024 * 1024;

describe('FilesService', () => {
  let prisma: PrismaMock;
  let service: FilesService;
  const s3 = {
    createPresignedUploadUrl: jest.fn(),
    createPresignedDownloadUrl: jest.fn(),
    getObjectMetadata: jest.fn(),
    getPublicUrl: jest.fn((key: string, bucket: string) => `https://cdn.test/${bucket}/${key}`),
    deleteObject: jest.fn(),
  };

  beforeEach(async () => {
    prisma = createPrismaMock();
    s3.createPresignedUploadUrl.mockImplementation(async (params: { folder: string; isPublic: boolean }) => ({
      url: 'https://s3.test/put',
      key: `${params.folder}/obj.jpg`,
      bucket: 'test',
      method: 'PUT',
      expiresIn: 900,
      expiresAt: TEST_NOW,
      isPublic: params.isPublic,
    }));
    prisma.file.create.mockImplementation((async ({ data }: { data: object }) => buildFile(data)) as never);
    const module = await createTestingModule(
      [FilesService],
      [
        { token: PrismaService, useValue: prisma },
        { token: S3Service, useValue: s3 },
      ],
    );
    service = module.get(FilesService);
  });

  afterEach(useRealClock);

  describe('createPresignedUpload', () => {
    const input = (o: Partial<Parameters<FilesService['createPresignedUpload']>[0]> = {}) => ({
      filename: 'photo.jpg',
      contentType: 'image/jpeg',
      fileSize: 2 * MB,
      featureType: FileFeatureType.PROFILE_PHOTO,
      ...o,
    });

    it('stages a PENDING row owned by the caller under files/<userId>/<feature>/ (ENG-48)', async () => {
      const result = await service.createPresignedUpload(input({ folder: 'onboarding' }), 'u1');
      expect(s3.createPresignedUploadUrl).toHaveBeenCalledWith(
        expect.objectContaining({
          folder: 'files/u1/profile_photo/onboarding',
          contentType: 'image/jpeg',
          contentLength: 2 * MB,
        }),
      );
      expect(prisma.file.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ownerUserId: 'u1',
          storageKey: 'files/u1/profile_photo/onboarding/obj.jpg',
          status: FileStatus.PENDING,
          featureType: FileFeatureType.PROFILE_PHOTO,
          isPublic: false,
        }),
      });
      expect(result).toMatchObject({ uploadUrl: 'https://s3.test/put', expiresIn: 900, expiresAt: TEST_NOW });
      expect(result.file.key).toBe('files/u1/profile_photo/onboarding/obj.jpg');
    });

    it.each([
      [FileFeatureType.PROFILE_PHOTO, 'application/pdf', 1 * MB],
      [FileFeatureType.PROFILE_PHOTO, 'image/jpeg', 10 * MB + 1],
      [FileFeatureType.CHAT_PHOTO, 'image/gif', 1 * MB],
      [FileFeatureType.VERIFICATION_SELFIE, 'image/png', 11 * MB],
      [FileFeatureType.SUPPORT_SCREENSHOT, 'image/png', 5 * MB + 1],
      [FileFeatureType.PROFILE_VIDEO, 'video/avi', 1 * MB],
      [FileFeatureType.PROFILE_VIDEO, 'video/mp4', 30 * MB + 1],
    ])(
      'ENG-56: %s with %s of %i bytes is FILE_INVALID with contentTypes and maxBytes',
      async (featureType, contentType, fileSize) => {
        await expect(
          service.createPresignedUpload(input({ featureType, contentType, fileSize }), 'u1'),
        ).rejects.toMatchObject({
          code: FileErrorCode.FILE_INVALID,
          response: expect.objectContaining({
            contentTypes: expect.any(Array),
            maxBytes: expect.any(Number),
          }),
        });
        expect(s3.createPresignedUploadUrl).not.toHaveBeenCalled();
        expect(prisma.file.create).not.toHaveBeenCalled();
      },
    );

    it('APP-15: a support screenshot of exactly 5 MB is accepted', async () => {
      await service.createPresignedUpload(
        input({
          featureType: FileFeatureType.SUPPORT_SCREENSHOT,
          contentType: 'image/png',
          fileSize: 5 * MB,
        }),
        'u1',
      );
      expect(prisma.file.create).toHaveBeenCalled();
    });

    it.each([
      FileFeatureType.CHAT_PHOTO,
      FileFeatureType.CHAT_VOICE,
      FileFeatureType.PROFILE_VIDEO,
      FileFeatureType.VERIFICATION_SELFIE,
      FileFeatureType.SUPPORT_SCREENSHOT,
    ])('%s stays private even when isPublic is asked for', async (featureType) => {
      const contentType =
        featureType === FileFeatureType.PROFILE_VIDEO
          ? 'video/mp4'
          : featureType === FileFeatureType.CHAT_VOICE
            ? 'audio/mp4'
            : 'image/jpeg';
      await service.createPresignedUpload(
        input({ featureType, contentType, isPublic: true, fileSize: 1 * MB }),
        'u1',
      );
      expect(s3.createPresignedUploadUrl).toHaveBeenCalledWith(expect.objectContaining({ isPublic: false }));
      expect(prisma.file.create).toHaveBeenCalledWith({ data: expect.objectContaining({ isPublic: false }) });
    });

    it('a profile photo follows the isPublic flag and then carries its public URL', async () => {
      const result = await service.createPresignedUpload(input({ isPublic: true }), 'u1');
      expect(s3.createPresignedUploadUrl).toHaveBeenCalledWith(expect.objectContaining({ isPublic: true }));
      expect(result.file.url).toBe('https://cdn.test/test/files/u1/profile_photo/obj.jpg');
    });
  });

  describe('confirmUpload', () => {
    const pending = buildFile({ id: 'f1', ownerUserId: 'u1', contentType: 'image/jpeg', size: 1000 });

    it('ENG-56: marks a pending upload UPLOADED when the object matches the declared size and type', async () => {
      prisma.file.findFirst
        .mockResolvedValueOnce(pending)
        .mockResolvedValueOnce({ ...pending, status: FileStatus.UPLOADED, etag: 'e1' });
      s3.getObjectMetadata.mockResolvedValue({ contentLength: 1000, contentType: 'image/jpeg', etag: 'e1' });
      prisma.file.updateMany.mockResolvedValue({ count: 1 });
      await expect(service.confirmUpload('f1', 'u1')).resolves.toMatchObject({
        id: 'f1',
        status: FileStatus.UPLOADED,
        etag: 'e1',
      });
      expect(prisma.file.updateMany).toHaveBeenCalledWith({
        where: { id: 'f1', ownerUserId: 'u1', status: FileStatus.PENDING },
        data: { status: FileStatus.UPLOADED, etag: 'e1' },
      });
    });

    it('scopes the lookup to the caller: another member’s file is NOT_FOUND', async () => {
      prisma.file.findFirst.mockResolvedValue(null);
      await expect(service.confirmUpload('f1', 'intruder')).rejects.toMatchObject({
        code: FileErrorCode.NOT_FOUND,
      });
      expect(prisma.file.findFirst).toHaveBeenCalledWith({ where: { id: 'f1', ownerUserId: 'intruder' } });
    });

    it.each([FileStatus.UPLOADED, FileStatus.ATTACHED])(
      'is idempotent for a file already %s',
      async (status) => {
        prisma.file.findFirst.mockResolvedValue({ ...pending, status });
        await expect(service.confirmUpload('f1', 'u1')).resolves.toMatchObject({ status });
        expect(s3.getObjectMetadata).not.toHaveBeenCalled();
      },
    );

    it('ENG-56: a deleted upload is FILE_UNAVAILABLE', async () => {
      prisma.file.findFirst.mockResolvedValue({ ...pending, status: FileStatus.DELETED });
      await expect(service.confirmUpload('f1', 'u1')).rejects.toMatchObject({
        code: FileErrorCode.FILE_UNAVAILABLE,
      });
    });

    it.each([
      ['missing', null],
      ['a different size', { contentLength: 999, contentType: 'image/jpeg' }],
      ['a different type', { contentLength: 1000, contentType: 'image/png' }],
    ])('ENG-56: an object that is %s is FILE_MISMATCH', async (_, meta) => {
      prisma.file.findFirst.mockResolvedValue(pending);
      s3.getObjectMetadata.mockResolvedValue(meta);
      await expect(service.confirmUpload('f1', 'u1')).rejects.toMatchObject({
        code: FileErrorCode.FILE_MISMATCH,
      });
      expect(prisma.file.updateMany).not.toHaveBeenCalled();
    });

    it('ENG-56: a file that changed state during confirmation is FILE_UNAVAILABLE', async () => {
      prisma.file.findFirst
        .mockResolvedValueOnce(pending)
        .mockResolvedValueOnce({ ...pending, status: FileStatus.DELETED });
      s3.getObjectMetadata.mockResolvedValue({ contentLength: 1000, contentType: 'image/jpeg' });
      prisma.file.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.confirmUpload('f1', 'u1')).rejects.toMatchObject({
        code: FileErrorCode.FILE_UNAVAILABLE,
      });
    });

    it('a concurrent confirm that already won returns the uploaded file', async () => {
      prisma.file.findFirst
        .mockResolvedValueOnce(pending)
        .mockResolvedValueOnce({ ...pending, status: FileStatus.UPLOADED });
      s3.getObjectMetadata.mockResolvedValue({ contentLength: 1000, contentType: 'image/jpeg' });
      prisma.file.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.confirmUpload('f1', 'u1')).resolves.toMatchObject({ status: FileStatus.UPLOADED });
    });
  });

  describe('getFile', () => {
    it('returns an owned file and is NOT_FOUND otherwise', async () => {
      prisma.file.findFirst.mockResolvedValueOnce(buildFile({ id: 'f1' }));
      await expect(service.getFile('f1', 'u1')).resolves.toMatchObject({ id: 'f1' });
      prisma.file.findFirst.mockResolvedValueOnce(null);
      await expect(service.getFile('f1', 'u1')).rejects.toMatchObject({ code: FileErrorCode.NOT_FOUND });
    });
  });

  describe('attach / release', () => {
    it('attach claims only the caller’s UPLOADED file, inside the given transaction', async () => {
      const tx = createPrismaMock();
      tx.file.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
      await expect(service.attach('f1', 'u1', tx)).resolves.toBe(true);
      await expect(service.attach('f1', 'u1', tx)).resolves.toBe(false);
      expect(tx.file.updateMany).toHaveBeenCalledWith({
        where: { id: 'f1', ownerUserId: 'u1', status: FileStatus.UPLOADED },
        data: { status: FileStatus.ATTACHED },
      });
      expect(prisma.file.updateMany).not.toHaveBeenCalled();
    });

    it('release hands an attached file back to the cleanup as DELETED', async () => {
      await service.release('f1');
      expect(prisma.file.updateMany).toHaveBeenCalledWith({
        where: { id: 'f1', status: FileStatus.ATTACHED },
        data: { status: FileStatus.DELETED },
      });
    });
  });

  describe('getReadUrl', () => {
    it('PRO-39: signs a GET for a private object and uses the public URL for a public one', async () => {
      s3.createPresignedDownloadUrl.mockResolvedValue({ url: 'https://s3.test/get' });
      await expect(service.getReadUrl('k', 'b', false, 300)).resolves.toBe('https://s3.test/get');
      expect(s3.createPresignedDownloadUrl).toHaveBeenCalledWith({ key: 'k', bucket: 'b', expiresIn: 300 });
      await expect(service.getReadUrl('k', 'b', true)).resolves.toBe('https://cdn.test/b/k');
    });
  });

  describe('cleanupOrphans', () => {
    it('retires files older than 24 h that are not attached, deletes the object, then the row', async () => {
      useFixedClock(TEST_NOW);
      const orphan = buildFile({ id: 'old', storageKey: 'files/u1/profile_photo/a.jpg', bucket: 'test' });
      prisma.file.findMany.mockResolvedValue([orphan]);
      prisma.file.updateMany.mockResolvedValue({ count: 1 });
      await service.cleanupOrphans();
      expect(prisma.file.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: { in: [FileStatus.PENDING, FileStatus.UPLOADED, FileStatus.DELETED] },
            createdAt: { lt: new Date(TEST_NOW.getTime() - 24 * 3600 * 1000) },
          },
          take: 100,
        }),
      );
      expect(s3.deleteObject).toHaveBeenCalledWith('files/u1/profile_photo/a.jpg', 'test');
      expect(prisma.file.deleteMany).toHaveBeenCalledWith({
        where: { id: 'old', status: FileStatus.DELETED },
      });
    });

    it('leaves the object alone when an owner attached the file meanwhile', async () => {
      prisma.file.findMany.mockResolvedValue([buildFile({ id: 'raced' })]);
      prisma.file.updateMany.mockResolvedValue({ count: 0 });
      await service.cleanupOrphans();
      expect(s3.deleteObject).not.toHaveBeenCalled();
      expect(prisma.file.deleteMany).not.toHaveBeenCalled();
    });

    it('keeps the tombstone row when the object delete fails, for the next run', async () => {
      prisma.file.findMany.mockResolvedValue([buildFile({ id: 'stuck' })]);
      prisma.file.updateMany.mockResolvedValue({ count: 1 });
      s3.deleteObject.mockRejectedValueOnce(new Error('s3 down'));
      await expect(service.cleanupOrphans()).rejects.toThrow('s3 down');
      expect(prisma.file.deleteMany).not.toHaveBeenCalled();
    });
  });
});
