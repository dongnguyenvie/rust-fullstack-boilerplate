import type { MemberPrincipal } from '@core/auth/principals';
import { PhotosResolver } from './photos.resolver';
import type { PhotosService } from './photos.service';

describe('PhotosResolver', () => {
  const photos = {
    myPhotos: jest.fn(),
    createUpload: jest.fn(),
    confirmUpload: jest.fn(),
    reorder: jest.fn(),
    delete: jest.fn(),
    url: jest.fn(),
  };
  const member = { id: 'user-1' } as MemberPrincipal;
  let resolver: PhotosResolver;

  // @MemberGuard() pulls in the auth guards' providers, so the resolver is built directly (ENG-444).
  beforeEach(() => {
    resolver = new PhotosResolver(photos as unknown as PhotosService);
  });

  it('lists the member’s photos under `photos` (PRO-25)', async () => {
    photos.myPhotos.mockResolvedValue([{ id: 'p1' }]);
    await expect(resolver.myPhotos(member)).resolves.toEqual({ photos: [{ id: 'p1' }] });
    expect(photos.myPhotos).toHaveBeenCalledWith('user-1');
  });

  it('wraps the upload in `upload` (PRO-28)', async () => {
    const input = { contentType: 'image/jpeg', sizeBytes: 1 };
    photos.createUpload.mockResolvedValue({ uploadId: 'f1' });
    await expect(resolver.createPhotoUpload(member, input)).resolves.toEqual({ upload: { uploadId: 'f1' } });
    expect(photos.createUpload).toHaveBeenCalledWith('user-1', input);
  });

  it('wraps the confirmed photo in `photo`', async () => {
    const input = { uploadId: 'f1', width: 400, height: 400 };
    photos.confirmUpload.mockResolvedValue({ id: 'p1' });
    await expect(resolver.confirmPhotoUpload(member, input)).resolves.toEqual({ photo: { id: 'p1' } });
    expect(photos.confirmUpload).toHaveBeenCalledWith('user-1', input);
  });

  it('passes the ordered ids to reorder (PRO-22)', async () => {
    photos.reorder.mockResolvedValue([]);
    await expect(resolver.reorderPhotos(member, { photoIds: ['a', 'b'] })).resolves.toEqual({ photos: [] });
    expect(photos.reorder).toHaveBeenCalledWith('user-1', ['a', 'b']);
  });

  it('answers a delete with `ok`', async () => {
    photos.delete.mockResolvedValue(true);
    await expect(resolver.deletePhoto(member, { id: 'p1' })).resolves.toEqual({ ok: true });
    expect(photos.delete).toHaveBeenCalledWith('user-1', 'p1');
  });

  it('resolves `url` through the service (PRO-39)', async () => {
    photos.url.mockResolvedValue('https://u');
    const photo = { storageKey: 'k', bucket: 'b' } as never;
    await expect(resolver.url(photo)).resolves.toBe('https://u');
    expect(photos.url).toHaveBeenCalledWith(photo);
  });
});
