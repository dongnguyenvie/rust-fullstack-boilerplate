import { DevicePlatform } from '@repo/core';
import {
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  TEST_NOW,
  type PrismaMock,
} from '@test/index';
import { CacheService } from '@core/cache/cache.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { APP_CONFIG_CACHE_KEY, APP_CONFIG_ROW_ID } from './app-config.constants';
import { AppConfigService, type AppConfigSnapshot } from './app-config.service';

type AppConfigRow = {
  id: string;
  minVersionIos: string | null;
  minVersionAndroid: string | null;
  latestVersionIos: string | null;
  latestVersionAndroid: string | null;
  storeUrlIos: string | null;
  storeUrlAndroid: string | null;
  maintenanceEnabled: boolean;
  maintenanceMessageEn: string | null;
  maintenanceMessageVi: string | null;
  maintenanceEndsAt: Date | null;
  updatedAt: Date;
  updatedById: string | null;
};

function row(o: Partial<AppConfigRow> = {}): AppConfigRow {
  return {
    id: APP_CONFIG_ROW_ID,
    minVersionIos: null,
    minVersionAndroid: null,
    latestVersionIos: null,
    latestVersionAndroid: null,
    storeUrlIos: null,
    storeUrlAndroid: null,
    maintenanceEnabled: false,
    maintenanceMessageEn: null,
    maintenanceMessageVi: null,
    maintenanceEndsAt: null,
    updatedAt: TEST_NOW,
    updatedById: null,
    ...o,
  };
}

function snapshot(o: Partial<AppConfigSnapshot> = {}): AppConfigSnapshot {
  return {
    minVersionIos: null,
    minVersionAndroid: null,
    latestVersionIos: null,
    latestVersionAndroid: null,
    storeUrlIos: null,
    storeUrlAndroid: null,
    maintenanceEnabled: false,
    maintenanceMessageEn: null,
    maintenanceMessageVi: null,
    maintenanceEndsAt: null,
    updatedAt: TEST_NOW.toISOString(),
    ...o,
  };
}

const CONFIGURED = row({
  minVersionIos: '2.0.0',
  minVersionAndroid: '1.5.0',
  latestVersionIos: '2.3.0',
  latestVersionAndroid: '1.8.0',
  storeUrlIos: 'https://apps.apple.com/app/x',
  storeUrlAndroid: 'https://play.google.com/store/apps/details?id=x',
});

describe('AppConfigService', () => {
  let service: AppConfigService;
  let prisma: PrismaMock;
  let cache: CacheService;
  const audit = { record: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    audit.record.mockReset().mockResolvedValue(undefined);
    const redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host/port: start each test from an empty cache.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [AppConfigService, CacheService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: AdminAuditService, useValue: audit },
      ],
    );
    service = module.get(AppConfigService);
    cache = module.get(CacheService);
  });

  const upsert = () => prisma.appConfig.upsert as unknown as jest.Mock;

  describe('get', () => {
    it('APP-28: creates the single default row on first read and returns it as a snapshot', async () => {
      upsert().mockResolvedValue(row({ maintenanceEndsAt: new Date('2026-03-16T00:00:00.000Z') }));
      const config = await service.get();
      expect(upsert()).toHaveBeenCalledWith({
        where: { id: APP_CONFIG_ROW_ID },
        create: { id: APP_CONFIG_ROW_ID },
        update: {},
      });
      expect(config).toEqual(snapshot({ maintenanceEndsAt: '2026-03-16T00:00:00.000Z' }));
    });

    it('APP-28: serves the cached row without reading the database again', async () => {
      upsert().mockResolvedValue(CONFIGURED);
      const first = await service.get();
      const second = await service.get();
      expect(second).toEqual(first);
      expect(upsert()).toHaveBeenCalledTimes(1);
      await expect(cache.get(APP_CONFIG_CACHE_KEY)).resolves.toEqual(first);
    });
  });

  describe('isMaintenanceActive', () => {
    const now = new Date('2026-03-15T09:00:00.000Z');

    it('APP-25: is off when maintenance is disabled', () => {
      expect(service.isMaintenanceActive(snapshot(), now)).toBe(false);
    });

    it('APP-25: is on when enabled without an end time', () => {
      expect(service.isMaintenanceActive(snapshot({ maintenanceEnabled: true }), now)).toBe(true);
    });

    it('APP-25: is on until ends_at, then off by itself', () => {
      const config = snapshot({ maintenanceEnabled: true, maintenanceEndsAt: '2026-03-15T10:00:00.000Z' });
      expect(service.isMaintenanceActive(config, now)).toBe(true);
      expect(service.isMaintenanceActive(config, new Date('2026-03-15T10:00:00.000Z'))).toBe(false);
      expect(service.isMaintenanceActive(config, new Date('2026-03-15T11:00:00.000Z'))).toBe(false);
    });
  });

  describe('isBelowMinimum', () => {
    const config = snapshot({ minVersionIos: '2.0.0', minVersionAndroid: '1.5.0' });

    it('APP-22: compares against the minimum of the client platform', () => {
      expect(service.isBelowMinimum(config, DevicePlatform.IOS, '1.9.9')).toBe(true);
      expect(service.isBelowMinimum(config, DevicePlatform.IOS, '2.0.0')).toBe(false);
      expect(service.isBelowMinimum(config, DevicePlatform.ANDROID, '1.9.9')).toBe(false);
      expect(service.isBelowMinimum(config, DevicePlatform.ANDROID, '1.4.0')).toBe(true);
    });

    it('APP-21: web and an unknown platform have no minimum', () => {
      expect(service.isBelowMinimum(config, DevicePlatform.WEB, '0.0.1')).toBe(false);
      expect(service.isBelowMinimum(config, null, '0.0.1')).toBe(false);
    });

    it('APP-27: no minimum set means nobody is outdated', () => {
      expect(service.isBelowMinimum(snapshot(), DevicePlatform.IOS, '0.0.1')).toBe(false);
    });
  });

  describe('appStatus', () => {
    it('APP-22: forces the update below the minimum and points to the platform store', async () => {
      upsert().mockResolvedValue(CONFIGURED);
      await expect(service.appStatus(DevicePlatform.IOS, '1.0.0')).resolves.toEqual({
        forceUpdate: true,
        softUpdate: false,
        maintenance: { enabled: false, messageEn: null, messageVi: null, endsAt: null },
        storeUrl: 'https://apps.apple.com/app/x',
      });
    });

    it('APP-23: suggests a soft update between the minimum and the latest version', async () => {
      upsert().mockResolvedValue(CONFIGURED);
      const status = await service.appStatus(DevicePlatform.ANDROID, '1.6.0');
      expect(status).toMatchObject({
        forceUpdate: false,
        softUpdate: true,
        storeUrl: CONFIGURED.storeUrlAndroid,
      });
    });

    it('APP-23: an up-to-date build gets neither update', async () => {
      upsert().mockResolvedValue(CONFIGURED);
      await expect(service.appStatus(DevicePlatform.IOS, '2.3.0')).resolves.toMatchObject({
        forceUpdate: false,
        softUpdate: false,
      });
    });

    it('APP-21: web has no minimum, no latest version and no store link', async () => {
      upsert().mockResolvedValue(CONFIGURED);
      await expect(service.appStatus(DevicePlatform.WEB, '0.0.1')).resolves.toMatchObject({
        forceUpdate: false,
        softUpdate: false,
        storeUrl: null,
      });
    });

    it('APP-25: reports maintenance with its messages and end time while it is active', async () => {
      const endsAt = new Date(Date.now() + 3600_000);
      upsert().mockResolvedValue(
        row({
          maintenanceEnabled: true,
          maintenanceMessageEn: 'Back soon',
          maintenanceMessageVi: 'Sắp trở lại',
          maintenanceEndsAt: endsAt,
        }),
      );
      const status = await service.appStatus(DevicePlatform.IOS, '1.0.0');
      expect(status.maintenance).toEqual({
        enabled: true,
        messageEn: 'Back soon',
        messageVi: 'Sắp trở lại',
        endsAt,
      });
    });

    it('APP-25: maintenance past its end time is reported as off', async () => {
      upsert().mockResolvedValue(
        row({ maintenanceEnabled: true, maintenanceEndsAt: new Date(Date.now() - 1000) }),
      );
      const status = await service.appStatus(DevicePlatform.IOS, '1.0.0');
      expect(status.maintenance.enabled).toBe(false);
    });
  });

  describe('current', () => {
    it('APP-28: gives the admin the stored values, maintenance as switched on', async () => {
      upsert().mockResolvedValue(
        row({
          ...CONFIGURED,
          maintenanceEnabled: true,
          maintenanceEndsAt: new Date('2020-01-01T00:00:00.000Z'),
        }),
      );
      const config = await service.current();
      expect(config).toEqual({
        minVersionIos: '2.0.0',
        minVersionAndroid: '1.5.0',
        latestVersionIos: '2.3.0',
        latestVersionAndroid: '1.8.0',
        storeUrlIos: CONFIGURED.storeUrlIos,
        storeUrlAndroid: CONFIGURED.storeUrlAndroid,
        maintenance: {
          enabled: true,
          messageEn: null,
          messageVi: null,
          endsAt: new Date('2020-01-01T00:00:00.000Z'),
        },
        updatedAt: TEST_NOW,
      });
    });
  });

  describe('update', () => {
    it('APP-28: writes only the given fields, clears explicit nulls and records who changed it', async () => {
      upsert()
        .mockResolvedValueOnce(CONFIGURED)
        .mockResolvedValueOnce(row({ ...CONFIGURED, minVersionIos: '2.1.0', storeUrlAndroid: null }));
      const result = await service.update(
        'admin-1',
        { minVersionIos: '2.1.0', storeUrlAndroid: null },
        { ip: '1.2.3.4', userAgent: 'ua' },
      );

      expect(upsert()).toHaveBeenLastCalledWith({
        where: { id: APP_CONFIG_ROW_ID },
        create: {
          id: APP_CONFIG_ROW_ID,
          minVersionIos: '2.1.0',
          storeUrlAndroid: null,
          updatedById: 'admin-1',
        },
        update: { minVersionIos: '2.1.0', storeUrlAndroid: null, updatedById: 'admin-1' },
      });
      expect(result).toMatchObject({
        minVersionIos: '2.1.0',
        storeUrlAndroid: null,
        minVersionAndroid: '1.5.0',
      });
    });

    it('APP-28: writes the change and its audit event in one transaction, with before and after', async () => {
      upsert()
        .mockResolvedValueOnce(CONFIGURED)
        .mockResolvedValueOnce(row({ ...CONFIGURED, maintenanceEnabled: true }));
      await service.update('admin-1', { maintenanceEnabled: true }, { ip: '1.2.3.4', userAgent: 'ua' });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'admin-1',
          action: AdminAuditAction.APP_CONFIG_UPDATE,
          entityType: AdminAuditEntity.APP_CONFIG,
          entityId: APP_CONFIG_ROW_ID,
          before: expect.objectContaining({ maintenanceEnabled: false }),
          after: expect.objectContaining({ maintenanceEnabled: true }),
          actorIp: '1.2.3.4',
          userAgent: 'ua',
        }),
        prisma,
      );
    });

    it('APP-28: invalidates the cached row so the next read sees the change', async () => {
      upsert()
        .mockResolvedValueOnce(CONFIGURED)
        .mockResolvedValueOnce(row({ ...CONFIGURED, minVersionIos: '3.0.0' }));
      await service.get();
      await service.update('admin-1', { minVersionIos: '3.0.0' });
      upsert().mockResolvedValueOnce(row({ ...CONFIGURED, minVersionIos: '3.0.0' }));
      await expect(service.get()).resolves.toMatchObject({ minVersionIos: '3.0.0' });
      expect(upsert()).toHaveBeenCalledTimes(3);
    });

    it('APP-25: returns the switch as stored, maintenance included', async () => {
      const endsAt = new Date('2026-03-15T12:00:00.000Z');
      upsert()
        .mockResolvedValueOnce(row())
        .mockResolvedValueOnce(
          row({ maintenanceEnabled: true, maintenanceMessageEn: 'Upgrade', maintenanceEndsAt: endsAt }),
        );
      const result = await service.update('admin-1', {
        maintenanceEnabled: true,
        maintenanceMessageEn: 'Upgrade',
        maintenanceEndsAt: endsAt,
      });
      expect(result.maintenance).toEqual({ enabled: true, messageEn: 'Upgrade', messageVi: null, endsAt });
    });

    it('APP-28: a failed audit write fails the update and leaves the cache untouched', async () => {
      upsert()
        .mockResolvedValueOnce(CONFIGURED)
        .mockResolvedValueOnce(row({ ...CONFIGURED, minVersionIos: '9.0.0' }));
      audit.record.mockRejectedValueOnce(new Error('db down'));
      await expect(service.update('admin-1', { minVersionIos: '9.0.0' })).rejects.toThrow('db down');
      await expect(service.get()).resolves.toMatchObject({ minVersionIos: '2.0.0' });
    });
  });
});
