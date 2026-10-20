import { Injectable } from '@nestjs/common';
import { DevicePlatform } from '@repo/core';
import { CacheService } from '@core/cache/cache.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import {
  APP_CONFIG_CACHE_KEY,
  APP_CONFIG_CACHE_TAG,
  APP_CONFIG_CACHE_TTL_S,
  APP_CONFIG_ROW_ID,
} from './app-config.constants';
import { isBelow } from './app-version';
import type { AppConfigModel, AppStatusOutput } from './dtos/app-config.dto';
import type { AdminUpdateAppConfigInput } from './dtos/admin-update-app-config.input';

export interface AppConfigSnapshot {
  minVersionIos: string | null;
  minVersionAndroid: string | null;
  latestVersionIos: string | null;
  latestVersionAndroid: string | null;
  storeUrlIos: string | null;
  storeUrlAndroid: string | null;
  maintenanceEnabled: boolean;
  maintenanceMessageEn: string | null;
  maintenanceMessageVi: string | null;
  /** ISO string: the snapshot is stored as JSON in Redis. */
  maintenanceEndsAt: string | null;
  updatedAt: string;
}

const UPDATABLE = [
  'minVersionIos',
  'minVersionAndroid',
  'latestVersionIos',
  'latestVersionAndroid',
  'storeUrlIos',
  'storeUrlAndroid',
  'maintenanceEnabled',
  'maintenanceMessageEn',
  'maintenanceMessageVi',
  'maintenanceEndsAt',
] as const;

/** Force update, soft update and maintenance mode (APP-21..28). The single row is cached in Redis. */
@Injectable()
export class AppConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly audit: AdminAuditService,
  ) {}

  /** Cached current settings; creates the row with defaults on first read. */
  async get(): Promise<AppConfigSnapshot> {
    const cached = await this.cache.get<AppConfigSnapshot>(APP_CONFIG_CACHE_KEY);
    if (cached) return cached;
    const row = await this.prisma.appConfig.upsert({
      where: { id: APP_CONFIG_ROW_ID },
      create: { id: APP_CONFIG_ROW_ID },
      update: {},
    });
    const snapshot = toSnapshot(row);
    await this.cache.set(APP_CONFIG_CACHE_KEY, snapshot, {
      ttl: APP_CONFIG_CACHE_TTL_S,
      tags: [APP_CONFIG_CACHE_TAG],
    });
    return snapshot;
  }

  /** True while maintenance is on and has not passed its `ends_at`. */
  isMaintenanceActive(config: AppConfigSnapshot, now = new Date()): boolean {
    if (!config.maintenanceEnabled) return false;
    return !config.maintenanceEndsAt || new Date(config.maintenanceEndsAt) > now;
  }

  /** True when this client build is below the minimum for its platform. */
  isBelowMinimum(config: AppConfigSnapshot, platform: DevicePlatform | null, version: string): boolean {
    if (platform === DevicePlatform.IOS) return isBelow(version, config.minVersionIos);
    if (platform === DevicePlatform.ANDROID) return isBelow(version, config.minVersionAndroid);
    return false;
  }

  async appStatus(platform: DevicePlatform, version: string): Promise<AppStatusOutput> {
    const config = await this.get();
    const forceUpdate = this.isBelowMinimum(config, platform, version);
    const latest =
      platform === DevicePlatform.IOS
        ? config.latestVersionIos
        : platform === DevicePlatform.ANDROID
          ? config.latestVersionAndroid
          : null;
    return {
      forceUpdate,
      softUpdate: !forceUpdate && isBelow(version, latest),
      maintenance: toMaintenance(config, this.isMaintenanceActive(config)),
      storeUrl:
        platform === DevicePlatform.IOS
          ? config.storeUrlIos
          : platform === DevicePlatform.ANDROID
            ? config.storeUrlAndroid
            : null,
    };
  }

  async current(): Promise<AppConfigModel> {
    const config = await this.get();
    return { ...toOutput(config), maintenance: toMaintenance(config, config.maintenanceEnabled) };
  }

  async update(
    actorId: string,
    input: AdminUpdateAppConfigInput,
    meta: { ip?: string | null; userAgent?: string | null } = {},
  ) {
    const data: Record<string, unknown> = {};
    for (const key of UPDATABLE) {
      if (input[key] !== undefined) data[key] = input[key];
    }
    const before = await this.get();
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.appConfig.upsert({
        where: { id: APP_CONFIG_ROW_ID },
        create: { id: APP_CONFIG_ROW_ID, ...data, updatedById: actorId },
        update: { ...data, updatedById: actorId },
      });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.APP_CONFIG_UPDATE,
          entityType: AdminAuditEntity.APP_CONFIG,
          entityId: APP_CONFIG_ROW_ID,
          before: { ...before },
          after: { ...toSnapshot(updated) },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return updated;
    });
    await this.cache.invalidateByTags(APP_CONFIG_CACHE_TAG);
    const snapshot = toSnapshot(row);
    return { ...toOutput(snapshot), maintenance: toMaintenance(snapshot, snapshot.maintenanceEnabled) };
  }
}

function toSnapshot(row: {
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
}): AppConfigSnapshot {
  return {
    minVersionIos: row.minVersionIos,
    minVersionAndroid: row.minVersionAndroid,
    latestVersionIos: row.latestVersionIos,
    latestVersionAndroid: row.latestVersionAndroid,
    storeUrlIos: row.storeUrlIos,
    storeUrlAndroid: row.storeUrlAndroid,
    maintenanceEnabled: row.maintenanceEnabled,
    maintenanceMessageEn: row.maintenanceMessageEn,
    maintenanceMessageVi: row.maintenanceMessageVi,
    maintenanceEndsAt: row.maintenanceEndsAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toMaintenance(config: AppConfigSnapshot, enabled: boolean) {
  return {
    enabled,
    messageEn: config.maintenanceMessageEn,
    messageVi: config.maintenanceMessageVi,
    endsAt: config.maintenanceEndsAt ? new Date(config.maintenanceEndsAt) : null,
  };
}

function toOutput(config: AppConfigSnapshot): Omit<AppConfigModel, 'maintenance'> {
  return {
    minVersionIos: config.minVersionIos,
    minVersionAndroid: config.minVersionAndroid,
    latestVersionIos: config.latestVersionIos,
    latestVersionAndroid: config.latestVersionAndroid,
    storeUrlIos: config.storeUrlIos,
    storeUrlAndroid: config.storeUrlAndroid,
    updatedAt: new Date(config.updatedAt),
  };
}
