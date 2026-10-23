import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { ModuleRef, Reflector } from '@nestjs/core';
import { ROLE_PERMISSIONS } from '@repo/core';
import { STAFF_ACCESS, type StaffAccess } from '../auth/staff-access.port';
import type { StaffPrincipal } from '../auth/principals';

export const PERMISSIONS_KEY = 'permissions';

/**
 * RBAC guard for admin-console routes: the admin's role grants the permission set in
 * `ROLE_PERMISSIONS` (packages/core, the only source), and the route needs EVERY permission it
 * lists. A route with no permissions = any signed-in admin.
 *
 * The resolved permission list is injected onto req.user.permissions so handlers can reuse it.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly moduleRef: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = this.getUser(context);
    if (!user) throw new ForbiddenException('Not authenticated');

    const access = this.moduleRef.get<symbol, StaffAccess>(STAFF_ACCESS, { strict: false });
    // ADM-20: a temporary password blocks every admin operation but the password change.
    access.assertPasswordChanged(user, context.getHandler().name);

    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const granted = new Set<string>(ROLE_PERMISSIONS[user.role] ?? []);
    user.permissions = [...granted] as StaffPrincipal['permissions'];

    if (requiredPermissions.every((p) => granted.has(p))) return true;

    // ADM-6: a denied admin call is audited (the access service throws FORBIDDEN).
    return access.deny(user.id, requiredPermissions, context.getHandler().name);
  }

  private getUser(context: ExecutionContext): StaffPrincipal | undefined {
    if (context.getType<GqlContextType>() === 'graphql') {
      return GqlExecutionContext.create(context).getContext().req?.user;
    }
    return context.switchToHttp().getRequest()?.user;
  }
}
