import { SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { AppConfigErrorCode, PermissionKey } from '@repo/core';
import { PERMISSIONS_KEY } from '@core/guards/permissions.guard';
import { AppConfigError } from './app-config.errors';
import type { AppConfigService, AppConfigSnapshot } from './app-config.service';
import { AppStatusGuard } from './app-status.guard';

const BASE: AppConfigSnapshot = {
  minVersionIos: '2.0.0',
  minVersionAndroid: '1.5.0',
  latestVersionIos: null,
  latestVersionAndroid: null,
  storeUrlIos: null,
  storeUrlAndroid: null,
  maintenanceEnabled: false,
  maintenanceMessageEn: null,
  maintenanceMessageVi: null,
  maintenanceEndsAt: null,
  updatedAt: '2026-03-15T09:00:00.000Z',
};

class MemberResolver {
  swipe() {
    return null;
  }
}

class StaffResolver {
  adminListUsers() {
    return null;
  }
}
SetMetadata(PERMISSIONS_KEY, [PermissionKey.APP_CONFIG_WRITE])(
  StaffResolver.prototype,
  'adminListUsers',
  Object.getOwnPropertyDescriptor(StaffResolver.prototype, 'adminListUsers')!,
);

interface GqlCall {
  fieldName?: string;
  headers?: Record<string, string | string[] | undefined>;
  cls?: new () => object;
  handler?: () => unknown;
}

function gqlContext({
  fieldName = 'swipe',
  headers = {},
  cls = MemberResolver,
  handler = MemberResolver.prototype.swipe,
}: GqlCall = {}) {
  const host = new ExecutionContextHost(
    [{}, {}, { req: { headers } }, { fieldName }],
    cls as never,
    handler as never,
  );
  host.setType('graphql');
  return host;
}

describe('AppStatusGuard', () => {
  let config: AppConfigSnapshot;
  const appConfig = {
    get: jest.fn(async () => config),
    isMaintenanceActive: jest.fn((c: AppConfigSnapshot) => c.maintenanceEnabled),
    isBelowMinimum: jest.fn((c: AppConfigSnapshot, platform: string, version: string) =>
      platform === 'IOS'
        ? version < (c.minVersionIos ?? '')
        : platform === 'ANDROID'
          ? version < (c.minVersionAndroid ?? '')
          : false,
    ),
  };
  const guard = new AppStatusGuard(new Reflector(), appConfig as unknown as AppConfigService);
  const maintenance = () => {
    config = {
      ...BASE,
      maintenanceEnabled: true,
      maintenanceMessageEn: 'Back soon',
      maintenanceMessageVi: 'Sắp trở lại',
      maintenanceEndsAt: '2026-03-15T12:00:00.000Z',
    };
  };

  beforeEach(() => {
    config = { ...BASE };
    jest.clearAllMocks();
  });

  it('APP-26: lets a current member build through', async () => {
    await expect(
      guard.canActivate(gqlContext({ headers: { 'x-platform': 'ios', 'x-app-version': '2.0.0' } })),
    ).resolves.toBe(true);
  });

  it('APP-26: refuses with MAINTENANCE (503) and the messages while maintenance is on', async () => {
    maintenance();
    const error = await guard.canActivate(gqlContext()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppConfigError);
    expect((error as AppConfigError).code).toBe(AppConfigErrorCode.MAINTENANCE);
    expect((error as AppConfigError).getStatus()).toBe(503);
    expect((error as AppConfigError).getResponse()).toMatchObject({
      messageEn: 'Back soon',
      messageVi: 'Sắp trở lại',
      endsAt: '2026-03-15T12:00:00.000Z',
    });
  });

  it('APP-26: refuses a build below the minimum with UPGRADE_REQUIRED (426)', async () => {
    const error = await guard
      .canActivate(gqlContext({ headers: { 'x-platform': 'ios', 'x-app-version': '1.9.0' } }))
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: AppConfigErrorCode.UPGRADE_REQUIRED });
    expect((error as AppConfigError).getStatus()).toBe(426);
    expect(appConfig.isBelowMinimum).toHaveBeenCalledWith(config, 'IOS', '1.9.0');
  });

  it('APP-26: reads the platform case-insensitively and accepts x-app-platform', async () => {
    await expect(
      guard.canActivate(gqlContext({ headers: { 'x-app-platform': 'Android', 'x-app-version': ' 1.0.0 ' } })),
    ).rejects.toMatchObject({ code: AppConfigErrorCode.UPGRADE_REQUIRED });
    expect(appConfig.isBelowMinimum).toHaveBeenCalledWith(config, 'ANDROID', '1.0.0');
  });

  it('APP-26: uses the first value of a repeated header', async () => {
    await expect(
      guard.canActivate(
        gqlContext({ headers: { 'x-platform': ['ios', 'android'], 'x-app-version': ['1.0.0'] } }),
      ),
    ).rejects.toMatchObject({ code: AppConfigErrorCode.UPGRADE_REQUIRED });
  });

  it('APP-27: a request without platform or version, or an unknown platform, is not checked for a minimum', async () => {
    await expect(guard.canActivate(gqlContext({ headers: { 'x-app-version': '0.0.1' } }))).resolves.toBe(
      true,
    );
    await expect(guard.canActivate(gqlContext({ headers: { 'x-platform': 'ios' } }))).resolves.toBe(true);
    await expect(
      guard.canActivate(gqlContext({ headers: { 'x-platform': 'symbian', 'x-app-version': '0.0.1' } })),
    ).resolves.toBe(true);
    expect(appConfig.isBelowMinimum).not.toHaveBeenCalled();
  });

  it('APP-27: an unreadable config never locks anyone out', async () => {
    appConfig.get.mockRejectedValueOnce(new Error('redis down'));
    await expect(
      guard.canActivate(gqlContext({ headers: { 'x-platform': 'ios', 'x-app-version': '0.0.1' } })),
    ).resolves.toBe(true);
  });

  it.each(['appStatus', 'legalDocument', 'legalDocumentVersions'])(
    'APP-26: %s stays open during maintenance and for old builds',
    async (fieldName) => {
      maintenance();
      await expect(
        guard.canActivate(
          gqlContext({ fieldName, headers: { 'x-platform': 'ios', 'x-app-version': '0.0.1' } }),
        ),
      ).resolves.toBe(true);
      expect(appConfig.get).not.toHaveBeenCalled();
    },
  );

  it('APP-25: admin operations guarded by permissions are exempt from maintenance', async () => {
    maintenance();
    await expect(
      guard.canActivate(
        gqlContext({
          fieldName: 'adminListUsers',
          cls: StaffResolver,
          handler: StaffResolver.prototype.adminListUsers,
        }),
      ),
    ).resolves.toBe(true);
    expect(appConfig.get).not.toHaveBeenCalled();
  });

  it('APP-26: only GraphQL operations are gated; other request types pass', async () => {
    maintenance();
    const host = new ExecutionContextHost(
      [{}, {}],
      MemberResolver as never,
      MemberResolver.prototype.swipe as never,
    );
    host.setType('http');
    await expect(guard.canActivate(host)).resolves.toBe(true);
  });

  it.each(['adminSignIn', 'adminVerifyTotp', 'adminRefresh', 'adminMe', 'adminSignOut'])(
    'APP-25: admin console %s (AdminAuthResolver) stays open during maintenance',
    async (fieldName) => {
      maintenance();
      class AdminAuthResolver {
        op() {
          return null;
        }
      }
      await expect(
        guard.canActivate(
          gqlContext({ fieldName, cls: AdminAuthResolver, handler: AdminAuthResolver.prototype.op }),
        ),
      ).resolves.toBe(true);
      expect(appConfig.get).not.toHaveBeenCalled();
    },
  );
});
