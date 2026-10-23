import { AdminErrorCode, AdminStatus, RoleName } from '@repo/core';
import { buildAdminAccount, createPrismaMock, type PrismaMock } from '@test/index';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { AdminError } from '../admin.errors';

jest.mock('./admin-auth.service', () => ({
  AdminAuthService: class {},
  hashPassword: jest.fn(async (p: string) => `hash:${p}`),
}));

import { AdminAccountsService } from './admin-accounts.service';

const meta = { ip: '1.1.1.1', userAgent: 'ua' };
const actor = { id: 'actor' } as StaffPrincipal;

describe('AdminAccountsService', () => {
  let prisma: PrismaMock;
  let service: AdminAccountsService;
  const audit = { record: jest.fn() };
  const auth = { revokeAllSessions: jest.fn() };
  const email = { send: jest.fn() };
  const config = { getOrThrow: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = createPrismaMock();
    config.getOrThrow.mockReturnValue('https://hf.test');
    email.send.mockResolvedValue(undefined);
    service = new AdminAccountsService(
      prisma,
      config as never,
      email as never,
      audit as never,
      auth as never,
    );
  });

  const errOf = async (p: Promise<unknown>) => (await p.catch((e) => e)) as AdminError;
  const row = (o = {}) =>
    buildAdminAccount({ id: 't1', role: RoleName.ADMIN, status: AdminStatus.ACTIVE, ...o });

  it('ADM-3: list returns accounts oldest first, without secrets', async () => {
    prisma.adminAccount.findMany.mockResolvedValue([row({ totpEnabledAt: new Date() })] as never);
    const [a] = await service.list();
    expect(prisma.adminAccount.findMany).toHaveBeenCalledWith({ orderBy: { createdAt: 'asc' } });
    expect(a).toMatchObject({ id: 't1', totpEnabled: true });
    expect(a).not.toHaveProperty('passwordHash');
  });

  describe('create', () => {
    beforeEach(() =>
      prisma.adminAccount.create.mockImplementation((async ({ data }: { data: { email: string } }) =>
        row({ id: 'n1', email: data.email })) as never),
    );

    it('ADM-20: creates with a temporary password, mails the invite, audits, and returns the password once', async () => {
      const res = await service.create(actor, ' New@B.co ', RoleName.ADMIN, meta);
      const { data } = prisma.adminAccount.create.mock.calls[0]![0] as { data: Record<string, unknown> };
      expect(data).toMatchObject({
        email: 'new@b.co',
        role: RoleName.ADMIN,
        mustChangePassword: true,
        createdById: 'actor',
      });
      expect(data.passwordHash).toBe(`hash:${res.temporaryPassword}`);
      expect(res.inviteEmailQueued).toBe(true);
      expect(email.send).toHaveBeenCalledWith(
        'admin-invite',
        'new@b.co',
        expect.objectContaining({
          temporaryPassword: res.temporaryPassword,
          signInUrl: 'https://hf.test/admin',
        }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'actor',
          action: AdminAuditAction.ADMIN_CREATE,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: 'n1',
          after: { role: RoleName.ADMIN },
        }),
        prisma,
      );
    });

    it('ADM-20: a mail failure does not undo the account', async () => {
      email.send.mockRejectedValue(new Error('smtp down'));
      const res = await service.create(actor, 'n@b.co', RoleName.ADMIN, meta);
      expect(res.inviteEmailQueued).toBe(false);
      expect(res.temporaryPassword).toEqual(expect.any(String));
    });

    it('EMAIL_IN_USE on a duplicate email, and no mail is sent', async () => {
      prisma.adminAccount.create.mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }));
      expect((await errOf(service.create(actor, 'n@b.co', RoleName.ADMIN, meta))).code).toBe(
        AdminErrorCode.EMAIL_IN_USE,
      );
      expect(email.send).not.toHaveBeenCalled();
    });

    it('other database errors are not disguised', async () => {
      prisma.adminAccount.create.mockRejectedValue(new Error('boom'));
      await expect(service.create(actor, 'n@b.co', RoleName.ADMIN, meta)).rejects.toThrow('boom');
    });
  });

  describe('setRole (ADM-5)', () => {
    it('changes the role and audits before/after in the transaction', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row({ role: RoleName.ADMIN }) as never);
      prisma.adminAccount.count.mockResolvedValue(1);
      prisma.adminAccount.update.mockResolvedValue(row({ role: RoleName.MODERATOR }) as never);
      const res = await service.setRole(actor, 't1', RoleName.MODERATOR, meta);
      expect(res.role).toBe(RoleName.MODERATOR);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.ADMIN_ROLE_SET,
          before: { role: RoleName.ADMIN },
          after: { role: RoleName.MODERATOR },
        }),
        prisma,
      );
    });

    it('ADM-5: nobody changes their own role', async () => {
      expect((await errOf(service.setRole(actor, 'actor', RoleName.MODERATOR, meta))).code).toBe(
        AdminErrorCode.SELF_CHANGE,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('NOT_FOUND for an unknown admin', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      expect((await errOf(service.setRole(actor, 't1', RoleName.MODERATOR, meta))).code).toBe(
        AdminErrorCode.NOT_FOUND,
      );
    });

    it('ADM-5: the last active admin cannot be demoted', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row() as never);
      prisma.adminAccount.count.mockResolvedValue(0);
      expect((await errOf(service.setRole(actor, 't1', RoleName.MODERATOR, meta))).code).toBe(
        AdminErrorCode.LAST_ADMIN,
      );
      expect(prisma.adminAccount.update).not.toHaveBeenCalled();
    });

    it('promoting a moderator never needs another admin', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row({ role: RoleName.MODERATOR }) as never);
      prisma.adminAccount.update.mockResolvedValue(row({ role: RoleName.ADMIN }) as never);
      await service.setRole(actor, 't1', RoleName.ADMIN, meta);
      expect(prisma.adminAccount.count).not.toHaveBeenCalled();
    });
  });

  describe('disable', () => {
    it('ADM-5: disables, revokes every session and audits', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row() as never);
      prisma.adminAccount.count.mockResolvedValue(1);
      prisma.adminAccount.update.mockResolvedValue(row({ status: AdminStatus.DISABLED }) as never);
      const res = await service.disable(actor, 't1', meta);
      expect(res.status).toBe(AdminStatus.DISABLED);
      expect(auth.revokeAllSessions).toHaveBeenCalledWith('t1', prisma);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.ADMIN_DISABLE,
          before: { status: AdminStatus.ACTIVE },
        }),
        prisma,
      );
    });

    it('SELF_CHANGE, NOT_FOUND and LAST_ADMIN', async () => {
      expect((await errOf(service.disable(actor, 'actor', meta))).code).toBe(AdminErrorCode.SELF_CHANGE);
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      expect((await errOf(service.disable(actor, 't1', meta))).code).toBe(AdminErrorCode.NOT_FOUND);
      prisma.adminAccount.findUnique.mockResolvedValue(row() as never);
      prisma.adminAccount.count.mockResolvedValue(0);
      expect((await errOf(service.disable(actor, 't1', meta))).code).toBe(AdminErrorCode.LAST_ADMIN);
      expect(auth.revokeAllSessions).not.toHaveBeenCalled();
    });

    it('an already disabled admin does not need another admin', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row({ status: AdminStatus.DISABLED }) as never);
      prisma.adminAccount.update.mockResolvedValue(row({ status: AdminStatus.DISABLED }) as never);
      await service.disable(actor, 't1', meta);
      expect(prisma.adminAccount.count).not.toHaveBeenCalled();
    });
  });

  describe('enable', () => {
    it('re-activates and clears the lockout', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row({ status: AdminStatus.DISABLED }) as never);
      prisma.adminAccount.update.mockResolvedValue(row() as never);
      await service.enable(actor, 't1', meta);
      expect(prisma.adminAccount.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { status: AdminStatus.ACTIVE, failedAttempts: 0, failedWindowStart: null, lockedUntil: null },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.ADMIN_ENABLE,
          before: { status: AdminStatus.DISABLED },
        }),
        prisma,
      );
    });

    it('NOT_FOUND for an unknown admin', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      expect((await errOf(service.enable(actor, 't1', meta))).code).toBe(AdminErrorCode.NOT_FOUND);
    });
  });

  describe('resetTotp (ACC-85)', () => {
    it('clears the authenticator and recovery codes, ends sessions and audits', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(row() as never);
      prisma.adminAccount.update.mockResolvedValue(row({ totpEnabledAt: null }) as never);
      const res = await service.resetTotp(actor, 't1', meta);
      expect(res.totpEnabled).toBe(false);
      expect(prisma.adminAccount.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null },
      });
      expect(prisma.adminRecoveryCode.deleteMany).toHaveBeenCalledWith({ where: { adminId: 't1' } });
      expect(auth.revokeAllSessions).toHaveBeenCalledWith('t1', prisma);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: AdminAuditAction.ADMIN_TOTP_RESET }),
        prisma,
      );
    });

    it('NOT_FOUND for an unknown admin', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      expect((await errOf(service.resetTotp(actor, 't1', meta))).code).toBe(AdminErrorCode.NOT_FOUND);
    });
  });
});
