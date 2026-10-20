import { DevicePlatform, LegalDocumentType, Locale } from '@repo/core';
import { createTestingModule } from '@test/index';
import type { StaffPrincipal } from '@core/auth/principals';
import { AppConfigResolver } from './app-config.resolver';
import { AppConfigService } from './app-config.service';
import { LegalDocumentsService } from './legal-documents.service';

describe('AppConfigResolver', () => {
  const appConfig = { appStatus: jest.fn(), current: jest.fn(), update: jest.fn() };
  const legal = { current: jest.fn(), currentVersions: jest.fn(), publish: jest.fn() };
  const admin = { id: 'admin-1' } as StaffPrincipal;
  const meta = { ip: '1.2.3.4', userAgent: 'ua' };
  let resolver: AppConfigResolver;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await createTestingModule(
      [AppConfigResolver],
      [
        { token: AppConfigService, useValue: appConfig },
        { token: LegalDocumentsService, useValue: legal },
      ],
    );
    resolver = module.get(AppConfigResolver);
  });

  it('APP-21: appStatus answers for the given platform and version', async () => {
    const status = { forceUpdate: false, softUpdate: true, maintenance: {}, storeUrl: null };
    appConfig.appStatus.mockResolvedValue(status);
    await expect(resolver.appStatus(DevicePlatform.IOS, '1.0.0')).resolves.toBe(status);
    expect(appConfig.appStatus).toHaveBeenCalledWith(DevicePlatform.IOS, '1.0.0');
  });

  it('APP-7: legalDocument wraps the current document (null when unpublished)', async () => {
    legal.current.mockResolvedValue(null);
    await expect(
      resolver.legalDocument({ type: LegalDocumentType.TERMS, locale: Locale.VI }),
    ).resolves.toEqual({ document: null });
    expect(legal.current).toHaveBeenCalledWith(LegalDocumentType.TERMS, Locale.VI);
  });

  it('APP-21: legalDocumentVersions wraps the current versions', async () => {
    legal.currentVersions.mockResolvedValue([
      { type: LegalDocumentType.TERMS, version: '1', publishedAt: null },
    ]);
    await expect(resolver.legalDocumentVersions()).resolves.toEqual({
      versions: [{ type: LegalDocumentType.TERMS, version: '1', publishedAt: null }],
    });
  });

  it('APP-28: adminAppConfig wraps the stored config', async () => {
    appConfig.current.mockResolvedValue({ minVersionIos: '1.0.0' });
    await expect(resolver.adminAppConfig()).resolves.toEqual({ appConfig: { minVersionIos: '1.0.0' } });
  });

  it('APP-28: adminUpdateAppConfig passes the admin id, input and client meta', async () => {
    appConfig.update.mockResolvedValue({ minVersionIos: '2.0.0' });
    const input = { minVersionIos: '2.0.0' };
    await expect(resolver.adminUpdateAppConfig(admin, input, meta)).resolves.toEqual({
      appConfig: { minVersionIos: '2.0.0' },
    });
    expect(appConfig.update).toHaveBeenCalledWith('admin-1', input, meta);
  });

  it('APP-11: adminPublishLegalDocument passes the admin id, input and client meta', async () => {
    const input = {
      type: LegalDocumentType.PRIVACY,
      locale: Locale.EN,
      version: '2026-11-01',
      content: '# P',
    };
    legal.publish.mockResolvedValue({ id: 'd1', ...input });
    await expect(resolver.adminPublishLegalDocument(admin, input, meta)).resolves.toEqual({
      document: { id: 'd1', ...input },
    });
    expect(legal.publish).toHaveBeenCalledWith('admin-1', input, meta);
  });
});
