import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { PermissionKey } from '@repo/core';
import { IS_PROTECTED_KEY, UnifiedAuthGuard } from './unified-auth.guard';
import { PERMISSIONS_KEY, PermissionsGuard } from './permissions.guard';

interface PoliciesGuardOptions {
  /**
   * Required permissions. The admin must hold EVERY listed one through their role
   * (`ROLE_PERMISSIONS`). Omit to allow any signed-in admin.
   *
   * Typed to PermissionKey on purpose: a raw string here would be a route that
   * silently never matches.
   */
  permissions?: PermissionKey[];
}

/**
 * Marks an admin-console route as protected (opt-in). Without this decorator the route is public.
 *
 * @example
 * // Any signed-in admin
 * @PoliciesGuard()
 *
 * // Requires the admin:write permission (granted through the admin's role)
 * @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
 */
export function PoliciesGuard(options?: PoliciesGuardOptions) {
  const { permissions = [] } = options ?? {};
  const decorators: (ClassDecorator | MethodDecorator | PropertyDecorator)[] = [
    SetMetadata(IS_PROTECTED_KEY, true),
    UseGuards(UnifiedAuthGuard),
    SetMetadata(PERMISSIONS_KEY, permissions),
    UseGuards(PermissionsGuard),
  ];
  return applyDecorators(...decorators);
}
