import { GUARDS_METADATA } from '@nestjs/common/constants';
import { createTestingModule } from '@test/index';
import { MemberAuthGuard } from '@core/guards/member-auth.guard';
import { PermissionsGuard } from '@core/guards/permissions.guard';
import { UnifiedAuthGuard } from '@core/guards/unified-auth.guard';
import type { StaffPrincipal } from '@core/auth/principals';
import { FilesResolver } from './files.resolver';
import { FilesService } from './files.service';

describe('FilesResolver', () => {
  const files = { createPresignedUpload: jest.fn(), confirmUpload: jest.fn() };
  const admin = { id: 'admin-1' } as StaffPrincipal;
  let resolver: FilesResolver;

  beforeEach(async () => {
    const module = await createTestingModule([FilesResolver], [{ token: FilesService, useValue: files }]);
    resolver = module.get(FilesResolver);
  });

  it('wraps the presigned upload in its payload and passes the admin id', async () => {
    const upload = { url: 'https://s3.test/put', fileId: 'f1' };
    files.createPresignedUpload.mockResolvedValue(upload);
    const input = { fileName: 'a.png' } as never;
    await expect(resolver.createPresignedUpload(admin, input)).resolves.toEqual({ upload });
    expect(files.createPresignedUpload).toHaveBeenCalledWith(input, 'admin-1');
  });

  it('confirms an upload by id', async () => {
    files.confirmUpload.mockResolvedValue({ id: 'f1' });
    await expect(resolver.confirmFileUpload(admin, { id: 'f1' } as never)).resolves.toEqual({
      file: { id: 'f1' },
    });
    expect(files.confirmUpload).toHaveBeenCalledWith('f1', 'admin-1');
  });

  it.each(['createPresignedUpload', 'confirmFileUpload'] as const)(
    'ENG-69: %s is admin-only (admin jwt chain, never the member chain)',
    (method) => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, FilesResolver.prototype[method]) as unknown[];
      expect(guards).toEqual(expect.arrayContaining([UnifiedAuthGuard, PermissionsGuard]));
      expect(guards).not.toContain(MemberAuthGuard);
    },
  );
});
