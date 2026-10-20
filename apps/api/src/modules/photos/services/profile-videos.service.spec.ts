import { EventEmitter2 } from '@nestjs/event-emitter';
import { FileFeatureType, PhotoErrorCode, PhotoModerationStatus } from '@repo/core';
import type { ProfileVideo } from '@core/prisma/generated';
import {
  createEventsSpy,
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  uuid,
  type PrismaMock,
} from '@test/index';
import { PrismaService } from '@core/prisma/prisma.service';
import { FilesService } from '@modules/files/files.service';
import { VIDEO_EVENTS } from '../photos.events';
import { PhotosService } from '../photos.service';
import { ProfileVideosService } from './profile-videos.service';

const USER = 'user-1';
const MB = 1024 * 1024;

function buildVideo(o: Partial<ProfileVideo> = {}): ProfileVideo {
  return {
    id: uuid(),
    userId: USER,
    fileId: uuid(),
    storageKey: 'files/user-1/profile_video/v.mp4',
    bucket: 'test',
    contentType: 'video/mp4',
    sizeBytes: 5 * MB,
    durationMs: 10_000,
    width: 720,
    height: 1280,
    moderationStatus: PhotoModerationStatus.APPROVED,
    rejectionReason: null,
    moderatedAt: TEST_NOW,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    deletedAt: null,
    ...o,
  } as ProfileVideo;
}

const videoFile = (o: Record<string, unknown> = {}) => ({
  id: 'file-1',
  key: 'files/user-1/profile_video/v.mp4',
  bucket: 'test',
  contentType: 'video/mp4',
  size: 5 * MB,
  featureType: FileFeatureType.PROFILE_VIDEO,
  ...o,
});

describe('ProfileVideosService', () => {
  let service: ProfileVideosService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  const files = {
    createPresignedUpload: jest.fn(),
    confirmUpload: jest.fn(),
    attach: jest.fn(),
    release: jest.fn(),
  };
  const photos = { url: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    events = createEventsSpy();
    const module = await createTestingModule(
      [ProfileVideosService],
      [
        { token: PrismaService, useValue: prisma },
        { token: FilesService, useValue: files },
        { token: PhotosService, useValue: photos },
        { token: EventEmitter2, useValue: events },
      ],
    );
    service = module.get(ProfileVideosService);
  });

  describe('createUpload', () => {
    it.each([
      ['an unsupported type', { contentType: 'video/avi', sizeBytes: MB, durationMs: 5000 }],
      ['a file over 30 MB', { contentType: 'video/mp4', sizeBytes: 30 * MB + 1, durationMs: 5000 }],
      ['a clip over 15 s', { contentType: 'video/mp4', sizeBytes: MB, durationMs: 15_001 }],
    ])('refuses %s with VIDEO_INVALID (PRO-150)', async (_label, input) => {
      await expect(service.createUpload(USER, input)).rejects.toMatchObject({
        code: PhotoErrorCode.VIDEO_INVALID,
      });
      expect(files.createPresignedUpload).not.toHaveBeenCalled();
    });

    it('stages a private PROFILE_VIDEO upload (PRO-151)', async () => {
      const expiresAt = new Date();
      files.createPresignedUpload.mockResolvedValue({
        file: { id: 'file-1' },
        uploadUrl: 'https://s3.test/put',
        expiresAt,
      });
      await expect(
        service.createUpload(USER, { contentType: 'video/quicktime', sizeBytes: MB, durationMs: 15_000 }),
      ).resolves.toEqual({ uploadId: 'file-1', uploadUrl: 'https://s3.test/put', expiresAt });
      expect(files.createPresignedUpload).toHaveBeenCalledWith(
        {
          filename: 'video.mov',
          contentType: 'video/quicktime',
          fileSize: MB,
          featureType: FileFeatureType.PROFILE_VIDEO,
          isPublic: false,
        },
        USER,
      );
    });
  });

  describe('confirmUpload', () => {
    const input = { uploadId: 'file-1', durationMs: 10_000, width: 720, height: 1280 };

    it('returns the video of an earlier confirm (idempotent, PRO-151)', async () => {
      const video = buildVideo({ fileId: 'file-1' });
      prisma.profileVideo.findFirst.mockResolvedValue(video);
      await expect(service.confirmUpload(USER, input)).resolves.toMatchObject({ id: video.id });
      expect(files.confirmUpload).not.toHaveBeenCalled();
    });

    it('refuses a file staged for another feature with VIDEO_INVALID', async () => {
      prisma.profileVideo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(videoFile({ featureType: FileFeatureType.PROFILE_PHOTO }));
      await expect(service.confirmUpload(USER, input)).rejects.toMatchObject({
        code: PhotoErrorCode.VIDEO_INVALID,
      });
    });

    it('re-checks the stored type and the duration with VIDEO_INVALID (PRO-150)', async () => {
      prisma.profileVideo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(videoFile());
      await expect(service.confirmUpload(USER, { ...input, durationMs: 20_000 })).rejects.toMatchObject({
        code: PhotoErrorCode.VIDEO_INVALID,
      });
    });

    it('refuses a file that can no longer be claimed with FILE_UNAVAILABLE', async () => {
      prisma.profileVideo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(videoFile());
      files.attach.mockResolvedValue(false);
      await expect(service.confirmUpload(USER, input)).rejects.toMatchObject({
        code: PhotoErrorCode.FILE_UNAVAILABLE,
      });
      expect(prisma.profileVideo.create).not.toHaveBeenCalled();
    });

    it('replaces the previous video, creates a PENDING one and emits photos.videoUploaded (PRO-150, MOD-71)', async () => {
      const old = buildVideo({ id: 'old', fileId: 'old-file' });
      const created = buildVideo({ fileId: 'file-1', moderationStatus: PhotoModerationStatus.PENDING });
      prisma.profileVideo.findFirst.mockResolvedValue(null);
      files.confirmUpload.mockResolvedValue(videoFile());
      files.attach.mockResolvedValue(true);
      prisma.profileVideo.findMany.mockResolvedValue([old]);
      prisma.profileVideo.create.mockResolvedValue(created);

      await expect(service.confirmUpload(USER, input)).resolves.toMatchObject({
        id: created.id,
        moderationStatus: 'PENDING',
      });
      expect(prisma.profileVideo.update).toHaveBeenCalledWith({
        where: { id: 'old' },
        data: { deletedAt: expect.any(Date) },
      });
      expect(files.release).toHaveBeenCalledWith('old-file', prisma);
      expect(prisma.profileVideo.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: USER,
          fileId: 'file-1',
          durationMs: 10_000,
          moderationStatus: PhotoModerationStatus.PENDING,
        }),
      });
      expect(events.named(VIDEO_EVENTS.uploaded)).toEqual([
        {
          event: VIDEO_EVENTS.uploaded,
          payload: {
            videoId: created.id,
            userId: USER,
            storageKey: created.storageKey,
            bucket: created.bucket,
          },
        },
      ]);
    });

    it('does not emit when a concurrent confirm created the video first', async () => {
      const video = buildVideo({ fileId: 'file-1' });
      prisma.profileVideo.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(video);
      files.confirmUpload.mockResolvedValue(videoFile());
      await expect(service.confirmUpload(USER, input)).resolves.toMatchObject({ id: video.id });
      expect(events.emitted).toHaveLength(0);
    });
  });

  describe('delete', () => {
    it('refuses with NOT_FOUND when there is no video', async () => {
      prisma.profileVideo.findMany.mockResolvedValue([]);
      await expect(service.delete(USER)).rejects.toMatchObject({ code: PhotoErrorCode.NOT_FOUND });
    });

    it('soft-deletes the video and releases its file', async () => {
      prisma.profileVideo.findMany.mockResolvedValue([buildVideo({ id: 'v1', fileId: 'f1' })]);
      await expect(service.delete(USER)).resolves.toBe(true);
      expect(prisma.profileVideo.update).toHaveBeenCalledWith({
        where: { id: 'v1' },
        data: { deletedAt: expect.any(Date) },
      });
      expect(files.release).toHaveBeenCalledWith('f1', prisma);
    });
  });

  describe('removeRejected', () => {
    it('takes a still-rejected video off the profile (MOD-71, MOD-7)', async () => {
      prisma.profileVideo.findFirst.mockResolvedValue(
        buildVideo({ id: 'v1', fileId: 'f1', moderationStatus: PhotoModerationStatus.REJECTED }),
      );
      await expect(service.removeRejected('v1')).resolves.toBe(true);
      expect(prisma.profileVideo.findFirst).toHaveBeenCalledWith({
        where: { id: 'v1', deletedAt: null, moderationStatus: PhotoModerationStatus.REJECTED },
      });
      expect(files.release).toHaveBeenCalledWith('f1', prisma);
    });

    it('returns false when it is already gone', async () => {
      prisma.profileVideo.findFirst.mockResolvedValue(null);
      await expect(service.removeRejected('v1')).resolves.toBe(false);
      expect(files.release).not.toHaveBeenCalled();
    });
  });

  describe('myVideo / visibleVideos / url', () => {
    it('gives the owner the video in any status, or null (PRO-153)', async () => {
      prisma.profileVideo.findFirst.mockResolvedValueOnce(
        buildVideo({ moderationStatus: PhotoModerationStatus.PENDING }),
      );
      await expect(service.myVideo(USER)).resolves.toMatchObject({ moderationStatus: 'PENDING' });
      prisma.profileVideo.findFirst.mockResolvedValueOnce(null);
      await expect(service.myVideo(USER)).resolves.toBeNull();
    });

    it('shows other members only the APPROVED video (PRO-153)', async () => {
      prisma.profileVideo.findMany.mockResolvedValue([buildVideo({ userId: 'a' })]);
      const result = await service.visibleVideos(['a', 'b']);
      expect(prisma.profileVideo.findMany).toHaveBeenCalledWith({
        where: {
          userId: { in: ['a', 'b'] },
          deletedAt: null,
          moderationStatus: PhotoModerationStatus.APPROVED,
        },
      });
      expect(result.has('a')).toBe(true);
      expect(result.has('b')).toBe(false);
      expect((await service.visibleVideos([])).size).toBe(0);
    });

    it('uses the photo URL rules (PRO-39)', async () => {
      photos.url.mockResolvedValue('https://cdn.test/v.mp4');
      await expect(service.url({ storageKey: 'k', bucket: 'b' })).resolves.toBe('https://cdn.test/v.mp4');
      expect(photos.url).toHaveBeenCalledWith({ storageKey: 'k', bucket: 'b' });
    });
  });
});
