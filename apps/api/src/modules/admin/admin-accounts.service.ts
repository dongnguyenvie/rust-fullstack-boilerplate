import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { RoleName } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { isUniqueViolation } from '@modules/@shared/utils/unique-violation.util';
import { AdminAuditService } from './admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from './admin-audit-vocabulary';
import { AdminAuthService, AdminPrincipal, hashPassword } from './admin-auth.service';
import { AdminError, AdminErrorCode } from './admin-error';
import { AdminStatus } from './admin.constants';
import type { ClientMeta } from '../auth/services/session.service';

type AdminRow = NonNullable<Awaited<ReturnType<PrismaService['adminAccount']['findUnique']>>>;

const toOutput = (a: AdminRow) => ({
  id: a.id,
  email: a.email,
  role: a.role as RoleName,
  status: a.status,
  totpEnabled: a.totpEnabledAt !== null,
  mustChangePassword: a.mustChangePassword,
  lockedUntil: a.lockedUntil,
  lastSignInAt: a.lastSignInAt,
  createdAt: a.createdAt,
});

/** Admin management (`admin:write`, ADM-3). Every change is audited in the same transaction. */
@Injectable()
export class AdminAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly auth: AdminAuthService,
  ) {}

  async list() {
    const rows = await this.prisma.adminAccount.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(toOutput);
  }

  /** Invite: creates the account with a temporary password the inviting admin hands over. */
  async create(actor: AdminPrincipal, email: string, role: RoleName, meta: ClientMeta) {
    const temporaryPassword = randomBytes(18).toString('base64url');
    const passwordHash = await hashPassword(temporaryPassword);
    try {
      const account = await this.prisma.$transaction(async (tx) => {
        const created = await tx.adminAccount.create({
          data: { email: email.trim().toLowerCase(), passwordHash, role, mustChangePassword: true, createdById: actor.id },
        });
        await this.audit.record(
          {
            actorId: actor.id,
            action: AdminAuditAction.ADMIN_CREATE,
            entityType: AdminAuditEntity.ADMIN_ACCOUNT,
            entityId: created.id,
            after: { role },
            actorIp: meta.ip,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return created;
      });
      return { account: toOutput(account), temporaryPassword };
    } catch (err) {
      if (isUniqueViolation(err)) throw new AdminError(AdminErrorCode.EMAIL_IN_USE);
      throw err;
    }
  }

  /** ADM-5: nobody changes their own role. The last active admin cannot be demoted. */
  async setRole(actor: AdminPrincipal, adminId: string, role: RoleName, meta: ClientMeta) {
    this.assertNotSelf(actor, adminId);
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.adminAccount.findUnique({ where: { id: adminId } });
      if (!target) throw new AdminError(AdminErrorCode.NOT_FOUND);
      if (target.role === RoleName.ADMIN && role !== RoleName.ADMIN) await this.assertOtherActiveAdmin(tx, adminId);

      const updated = await tx.adminAccount.update({ where: { id: adminId }, data: { role } });
      await this.audit.record(
        {
          actorId: actor.id,
          action: AdminAuditAction.ADMIN_ROLE_SET,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: adminId,
          before: { role: target.role },
          after: { role },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return toOutput(updated);
    });
  }

  /** Disabling ends the admin's sessions at once. */
  async disable(actor: AdminPrincipal, adminId: string, meta: ClientMeta) {
    this.assertNotSelf(actor, adminId);
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.adminAccount.findUnique({ where: { id: adminId } });
      if (!target) throw new AdminError(AdminErrorCode.NOT_FOUND);
      if (target.role === RoleName.ADMIN && target.status === AdminStatus.ACTIVE) await this.assertOtherActiveAdmin(tx, adminId);

      const updated = await tx.adminAccount.update({ where: { id: adminId }, data: { status: AdminStatus.DISABLED } });
      await this.auth.revokeAllSessions(adminId, tx);
      await this.audit.record(
        {
          actorId: actor.id,
          action: AdminAuditAction.ADMIN_DISABLE,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: adminId,
          before: { status: target.status },
          after: { status: AdminStatus.DISABLED },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return toOutput(updated);
    });
  }

  async enable(actor: AdminPrincipal, adminId: string, meta: ClientMeta) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.adminAccount.findUnique({ where: { id: adminId } });
      if (!target) throw new AdminError(AdminErrorCode.NOT_FOUND);
      const updated = await tx.adminAccount.update({
        where: { id: adminId },
        data: { status: AdminStatus.ACTIVE, failedAttempts: 0, failedWindowStart: null, lockedUntil: null },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          action: AdminAuditAction.ADMIN_ENABLE,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: adminId,
          before: { status: target.status },
          after: { status: AdminStatus.ACTIVE },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return toOutput(updated);
    });
  }

  /** Lost authenticator and recovery codes: the admin enrols again at next sign-in (ACC-85). */
  async resetTotp(actor: AdminPrincipal, adminId: string, meta: ClientMeta) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.adminAccount.findUnique({ where: { id: adminId } });
      if (!target) throw new AdminError(AdminErrorCode.NOT_FOUND);
      const updated = await tx.adminAccount.update({
        where: { id: adminId },
        data: { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null },
      });
      await tx.adminRecoveryCode.deleteMany({ where: { adminId } });
      await this.auth.revokeAllSessions(adminId, tx);
      await this.audit.record(
        {
          actorId: actor.id,
          action: AdminAuditAction.ADMIN_TOTP_RESET,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: adminId,
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return toOutput(updated);
    });
  }

  private assertNotSelf(actor: AdminPrincipal, adminId: string): void {
    if (actor.id === adminId) throw new AdminError(AdminErrorCode.SELF_CHANGE);
  }

  private async assertOtherActiveAdmin(tx: Pick<PrismaService, 'adminAccount'>, adminId: string): Promise<void> {
    const others = await tx.adminAccount.count({ where: { role: RoleName.ADMIN, status: AdminStatus.ACTIVE, id: { not: adminId } } });
    if (others === 0) throw new AdminError(AdminErrorCode.LAST_ADMIN);
  }
}
