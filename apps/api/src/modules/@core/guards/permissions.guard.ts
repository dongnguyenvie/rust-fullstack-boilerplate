import { CanActivate, ExecutionContext, ForbiddenException, HttpStatus, Injectable } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { ModuleRef, Reflector } from '@nestjs/core';
import { ErrorCode, Privilege, ROLE_PERMISSIONS } from '@repo/core';
import { AdminAccessService } from '../../admin/admin-access.service';
import { DomainError } from '../errors/domain-error';
import { RoleCacheService } from '../services/role-cache.service';

export const PRIVILEGES_KEY = 'privileges';
export const PERMISSIONS_KEY = 'permissions';

/**
 * RBAC guard — resolves User → Role → Permission and rejects on a missing
 * permission.
 *
 * Order of checks:
 *  1. SUPER_ADMIN privilege bypasses everything (break-glass).
 *  2. If the route lists required privileges and the user has one, allow.
 *  3. Otherwise resolve the user's role-derived permission set (Redis-cached)
 *     and require EVERY permission the route asks for.
 *  4. A route with neither privileges nor permissions = any authenticated user.
 *
 * The resolved permission list is injected onto req.user.permissions so
 * handlers can reuse it without re-querying.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly roleCache: RoleCacheService,
    private readonly moduleRef: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = this.getUser(context);
    if (!user) throw new ForbiddenException('Not authenticated');

    // ADM-20: a temporary password blocks every admin operation but the password change.
    if (user.role) {
      this.moduleRef.get(AdminAccessService, { strict: false }).assertPasswordChanged(user, context.getHandler().name);
    }

    const privileges: number[] = user.privileges ?? [];
    if (privileges.includes(Privilege.SUPER_ADMIN)) return true;

    const requiredPrivileges =
      this.reflector.getAllAndOverride<number[]>(PRIVILEGES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredPrivileges.length > 0 && requiredPrivileges.some((p) => privileges.includes(p))) {
      return true;
    }

    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    // An admin principal carries its role; the catalog in packages/core is the source of truth.
    // Anything else resolves role → permission set (Redis-cached) and is exposed to handlers.
    const roleIds: string[] = user.roleIds ?? [];
    const granted: Set<string> = user.role
      ? new Set<string>(ROLE_PERMISSIONS[user.role as keyof typeof ROLE_PERMISSIONS] ?? [])
      : roleIds.length
        ? await this.roleCache.permissionsFor(roleIds)
        : new Set<string>();
    user.permissions = [...granted];

    if (requiredPermissions.length === 0) {
      // No specific permission required. If the route also required a privilege
      // we already failed that above; otherwise any authenticated user passes.
      if (requiredPrivileges.length === 0) return true;
      throw new DomainError(ErrorCode.PERMISSION_REQUIRED, HttpStatus.FORBIDDEN);
    }

    const hasAll = requiredPermissions.every((p) => granted.has(p));
    if (hasAll) return true;

    // ADM-6: a denied admin call is audited (the access service throws FORBIDDEN).
    if (user.role) {
      const access = this.moduleRef.get(AdminAccessService, { strict: false });
      await access.deny(user.id, requiredPermissions, context.getHandler().name);
    }
    throw new DomainError(ErrorCode.PERMISSION_REQUIRED, HttpStatus.FORBIDDEN);
  }

  private getUser(context: ExecutionContext): any {
    if (context.getType<GqlContextType>() === 'graphql') {
      return GqlExecutionContext.create(context).getContext().req?.user;
    }
    return context.switchToHttp().getRequest()?.user;
  }
}
