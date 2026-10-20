import type { MemberPrincipal } from '@core/auth/principals';
import { ProfileVideosResolver } from './photos-videos.resolver';
import type { ProfileVideosService } from './services/profile-videos.service';

describe('ProfileVideosResolver', () => {
  const videos = {
    myVideo: jest.fn(),
    createUpload: jest.fn(),
    confirmUpload: jest.fn(),
    delete: jest.fn(),
    url: jest.fn(),
  };
  const member = { id: 'user-1' } as MemberPrincipal;
  let resolver: ProfileVideosResolver;

  // @MemberGuard() pulls in the auth guards' providers, so the resolver is built directly (ENG-444).
  beforeEach(() => {
    resolver = new ProfileVideosResolver(videos as unknown as ProfileVideosService);
  });

  it('returns the member’s video under `video`, null included (PRO-153)', async () => {
    videos.myVideo.mockResolvedValue(null);
    await expect(resolver.myVideo(member)).resolves.toEqual({ video: null });
    expect(videos.myVideo).toHaveBeenCalledWith('user-1');
  });

  it('wraps the upload in `upload` (PRO-151)', async () => {
    const input = { contentType: 'video/mp4', sizeBytes: 1, durationMs: 1000 };
    videos.createUpload.mockResolvedValue({ uploadId: 'f1' });
    await expect(resolver.createVideoUpload(member, input)).resolves.toEqual({ upload: { uploadId: 'f1' } });
    expect(videos.createUpload).toHaveBeenCalledWith('user-1', input);
  });

  it('wraps the confirmed video in `video`', async () => {
    const input = { uploadId: 'f1', durationMs: 1000, width: 1, height: 1 };
    videos.confirmUpload.mockResolvedValue({ id: 'v1' });
    await expect(resolver.confirmVideoUpload(member, input)).resolves.toEqual({ video: { id: 'v1' } });
    expect(videos.confirmUpload).toHaveBeenCalledWith('user-1', input);
  });

  it('answers a delete with `ok`', async () => {
    videos.delete.mockResolvedValue(true);
    await expect(resolver.deleteVideo(member)).resolves.toEqual({ ok: true });
    expect(videos.delete).toHaveBeenCalledWith('user-1');
  });

  it('resolves `url` through the service', async () => {
    videos.url.mockResolvedValue('https://u');
    await expect(resolver.url({ storageKey: 'k', bucket: 'b' } as never)).resolves.toBe('https://u');
  });
});
