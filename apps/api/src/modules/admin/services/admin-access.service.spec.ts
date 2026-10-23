import { AdminErrorCode, PermissionKey, RoleName } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { AdminError } from '../admin.errors';
import { AdminAccessService } from './admin-access.service';

const principal = (o: Partial<StaffPrincipal> = {}): StaffPrincipal => ({
  id: 'a1',
  email: 'a@b.co',
  role: RoleName.MODERATOR,
  sessionId: 's1',
  permissions: [PermissionKey.USER_READ],
  mustChangePassword: false,
  ...o,
});

describe('AdminAccessService', () => {
  const audit = { record: jest.fn() };
  const service = new AdminAccessService(audit as never);

  it('ADM-8: can() reads the permissions resolved for the principal', () => {
    expect(service.can(principal(), PermissionKey.USER_READ)).toBe(true);
    expect(service.can(principal(), PermissionKey.USER_BAN)).toBe(false);
  });

  it('ADM-8: require() passes silently when granted, without auditing', async () => {
    await expect(service.require(principal(), PermissionKey.USER_READ, 'adminUser')).resolves.toBeUndefined();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('ADM-6: require() refuses with PERMISSION_REQUIRED and writes a permission_denied audit entry', async () => {
    const err = await service.require(principal(), PermissionKey.USER_BAN, 'adminBanUser').catch((e) => e);
    expect(err).toBeInstanceOf(AdminError);
    expect(err.code).toBe(AdminErrorCode.PERMISSION_REQUIRED);
    expect(audit.record).toHaveBeenCalledWith({
      actorId: 'a1',
      action: AdminAuditAction.PERMISSION_DENIED,
      entityType: AdminAuditEntity.ADMIN_ACCOUNT,
      entityId: 'a1',
      after: { operation: 'adminBanUser', required: [PermissionKey.USER_BAN] },
    });
  });

  it('ADM-6: deny() records every required permission', async () => {
    await expect(service.deny('a1', ['x', 'y'], 'op')).rejects.toThrow(AdminErrorCode.PERMISSION_REQUIRED);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ after: { operation: 'op', required: ['x', 'y'] } }),
    );
  });

  describe('ADM-20: assertPasswordChanged', () => {
    it('lets an admin with a normal password do anything', () => {
      expect(() => service.assertPasswordChanged({ mustChangePassword: false }, 'adminUsers')).not.toThrow();
    });

    it.each(['adminChangePassword', 'adminMe', 'adminSignOut'])(
      'lets a temporary-password admin call %s',
      (op) => {
        expect(() => service.assertPasswordChanged({ mustChangePassword: true }, op)).not.toThrow();
      },
    );

    it('blocks every other operation with PASSWORD_CHANGE_REQUIRED', () => {
      expect(() => service.assertPasswordChanged({ mustChangePassword: true }, 'adminUsers')).toThrow(
        AdminErrorCode.PASSWORD_CHANGE_REQUIRED,
      );
    });
  });
});
