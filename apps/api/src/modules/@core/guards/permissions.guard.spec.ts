import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminErrorCode, PermissionKey, ROLE_PERMISSIONS, RoleName } from '@repo/core';
import type { StaffPrincipal } from '../auth/principals';
import { PERMISSIONS_KEY, PermissionsGuard } from './permissions.guard';

const principal = (role: RoleName, o: Partial<StaffPrincipal> = {}): StaffPrincipal => ({
  id: 'a1',
  email: 'a@b.co',
  role,
  sessionId: 's1',
  permissions: [],
  mustChangePassword: false,
  ...o,
});

function ctx(user: StaffPrincipal | undefined, handler: () => void) {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  const access = { assertPasswordChanged: jest.fn(), deny: jest.fn() };
  const moduleRef = { get: jest.fn(() => access) };
  const guard = new PermissionsGuard(new Reflector(), moduleRef as never);
  const route = (permissions?: PermissionKey[]) => {
    const handler = function adminThing() {};
    if (permissions) Reflect.defineMetadata(PERMISSIONS_KEY, permissions, handler);
    return handler;
  };
  const allPerms = Object.values(PermissionKey);
  const notGranted = (role: RoleName) => allPerms.find((p) => !ROLE_PERMISSIONS[role].includes(p));

  it('ADM-2: no principal is Forbidden', async () => {
    await expect(guard.canActivate(ctx(undefined, route()))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('ADM-4: a route with no permissions lets any signed-in admin in and fills req.user.permissions', async () => {
    const user = principal(RoleName.MODERATOR);
    await expect(guard.canActivate(ctx(user, route([])))).resolves.toBe(true);
    expect(user.permissions).toEqual(ROLE_PERMISSIONS[RoleName.MODERATOR]);
  });

  it('ADM-4: passes when the role grants every required permission', async () => {
    const required = ROLE_PERMISSIONS[RoleName.ADMIN].slice(0, 2);
    await expect(guard.canActivate(ctx(principal(RoleName.ADMIN), route(required)))).resolves.toBe(true);
    expect(access.deny).not.toHaveBeenCalled();
  });

  it('ADM-6: a missing permission is audited and refused through AdminAccessService.deny', async () => {
    const missing = notGranted(RoleName.MODERATOR);
    if (!missing) return;
    access.deny.mockRejectedValue(new ForbiddenException(AdminErrorCode.PERMISSION_REQUIRED));
    await expect(guard.canActivate(ctx(principal(RoleName.MODERATOR), route([missing])))).rejects.toThrow(
      ForbiddenException,
    );
    expect(access.deny).toHaveBeenCalledWith('a1', [missing], 'adminThing');
  });

  it('ADM-4: EVERY listed permission is required, one granted is not enough', async () => {
    const missing = notGranted(RoleName.MODERATOR);
    if (!missing) return;
    const granted = ROLE_PERMISSIONS[RoleName.MODERATOR][0]!;
    access.deny.mockRejectedValue(new ForbiddenException());
    await expect(
      guard.canActivate(ctx(principal(RoleName.MODERATOR), route([granted, missing]))),
    ).rejects.toThrow();
    expect(access.deny).toHaveBeenCalled();
  });

  it('ADM-20: a temporary password blocks the route with the handler name', async () => {
    access.assertPasswordChanged.mockImplementation(() => {
      throw new ForbiddenException('PASSWORD_CHANGE_REQUIRED');
    });
    const user = principal(RoleName.ADMIN, { mustChangePassword: true });
    await expect(guard.canActivate(ctx(user, route([])))).rejects.toThrow('PASSWORD_CHANGE_REQUIRED');
    expect(access.assertPasswordChanged).toHaveBeenCalledWith(user, 'adminThing');
    access.assertPasswordChanged.mockReset();
  });

  it('resolves the principal from the GraphQL context too', async () => {
    const user = principal(RoleName.ADMIN);
    const gqlCtx = {
      getType: () => 'graphql',
      getHandler: () => route([]),
      getClass: () => class {},
      getArgs: () => [{}, {}, { req: { user } }, {}],
      getArgByIndex: (i: number) => [{}, {}, { req: { user } }, {}][i],
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(gqlCtx)).resolves.toBe(true);
  });
});
