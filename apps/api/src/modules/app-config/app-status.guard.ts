import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { DevicePlatform, AppConfigErrorCode } from '@repo/core';
import { PERMISSIONS_KEY, PRIVILEGES_KEY } from '@core/guards/permissions.guard';
import { APP_STATUS_EXEMPT_OPERATIONS } from './app-config.constants';
import { AppConfigError } from './app-config.errors';
import { AppConfigService } from './app-config.service';

/** Legacy staff sign-in (admin console): staff are exempt from maintenance. */
const STAFF_RESOLVERS = new Set(['AuthResolver']);

function header(headers: Record<string, string | string[] | undefined> | undefined, ...names: string[]): string | null {
  for (const name of names) {
    const value = headers?.[name];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) return first.trim();
  }
  return null;
}

function toPlatform(value: string | null): DevicePlatform | null {
  const upper = value?.toUpperCase();
  return upper === DevicePlatform.IOS || upper === DevicePlatform.ANDROID || upper === DevicePlatform.WEB ? upper : null;
}

/**
 * Global guard (APP-25, APP-26): `MAINTENANCE` while maintenance is on, and `UPGRADE_REQUIRED` when the
 * client sends `x-platform` + `x-app-version` below the minimum for its platform. Exempt: admin operations
 * (anything guarded by permissions or privileges, and staff sign-in), `appStatus` and the legal queries.
 * Fails open: a clientless request has no version to compare and an unreadable config never locks anyone out.
 */
@Injectable()
export class AppStatusGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly appConfig: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType<GqlContextType>() !== 'graphql') return true;
    const gql = GqlExecutionContext.create(context);
    if (APP_STATUS_EXEMPT_OPERATIONS.has(gql.getInfo()?.fieldName)) return true;
    if (this.isStaffOperation(context)) return true;

    let config;
    try {
      config = await this.appConfig.get();
    } catch {
      return true;
    }

    if (this.appConfig.isMaintenanceActive(config)) {
      throw new AppConfigError(AppConfigErrorCode.MAINTENANCE, {
        messageEn: config.maintenanceMessageEn,
        messageVi: config.maintenanceMessageVi,
        endsAt: config.maintenanceEndsAt,
      });
    }

    const headers = gql.getContext<{ req?: { headers?: Record<string, string | string[] | undefined> } }>().req?.headers;
    const platform = toPlatform(header(headers, 'x-platform', 'x-app-platform'));
    const version = header(headers, 'x-app-version');
    if (platform && version && this.appConfig.isBelowMinimum(config, platform, version)) {
      throw new AppConfigError(AppConfigErrorCode.UPGRADE_REQUIRED);
    }
    return true;
  }

  private isStaffOperation(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const permissions = this.reflector.getAllAndOverride<unknown[] | undefined>(PERMISSIONS_KEY, targets);
    const privileges = this.reflector.getAllAndOverride<unknown[] | undefined>(PRIVILEGES_KEY, targets);
    return Boolean(permissions?.length || privileges?.length || STAFF_RESOLVERS.has(context.getClass().name));
  }
}
