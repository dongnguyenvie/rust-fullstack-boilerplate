import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { RoleName, AdminErrorCode, AdminStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { EMAIL_SERVICE, type IEmailService } from '@core/email/email.service.interface';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { AdminAuthService, hashPassword } from './admin-auth.service';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminError } from '../admin.errors';
import type { ClientMeta } from '@core/auth/session.service';

type AdminRow = NonNullable<Awaited<ReturnType<PrismaService['adminAccount']['findUnique']>>>;

const toOutput = (a: AdminRow) => ({
  id: a.id,
  email: a.email,
  role: a.role as RoleName,
  status: a.status as AdminStatus,
  totpEnabled: a.totpEnabledAt !== null,
  mustChangePassword: a.mustChangePassword,
  lockedUntil: a.lockedUntil,
  lastSignInAt: a.lastSignInAt,
  createdAt: a.createdAt,
});

/** Admin management (`admin:write`, ADM-3). Every change is audited in the same transaction. */
@Injectable()
export class AdminAccountsService {
  private readonly logger = new Logger(AdminAccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
    private readonly audit: AdminAuditService,
    private readonly auth: AdminAuthService,
  ) {}

  async list() {
    const rows = await this.prisma.adminAccount.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(toOutput);
  }

  /** Invite: creates the account with a temporary password and mails it to the invitee (ADM-20); the inviting admin also gets it once. */
  async create(actor: StaffPrincipal, email: string, role: RoleName, meta: ClientMeta) {
    const temporaryPassword = randomBytes(18).toString('base64url');
    const passwordHash = await hashPassword(temporaryPassword);
    try {
      const account = await this.prisma.$transaction(async (tx) => {
        const created = await tx.adminAccount.create({
          data: {
            email: email.trim().toLowerCase(),
            passwordHash,
            role,
            mustChangePassword: true,
            createdById: actor.id,
          },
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
      const inviteEmailQueued = await this.sendInvite(account.email, role, temporaryPassword);
      return { account: toOutput(account), temporaryPassword, inviteEmailQueued };
    } catch (err) {
      if (isUniqueViolation(err)) throw new AdminError(AdminErrorCode.EMAIL_IN_USE);
      throw err;
    }
  }

  /** ADM-5: nobody changes their own role. The last active admin cannot be demoted. */
  async setRole(actor: StaffPrincipal, adminId: string, role: RoleName, meta: ClientMeta) {
    this.assertNotSelf(actor, adminId);
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.adminAccount.findUnique({ where: { id: adminId } });
      if (!target) throw new AdminError(AdminErrorCode.NOT_FOUND);
      if (target.role === RoleName.ADMIN && role !== RoleName.ADMIN)
        await this.assertOtherActiveAdmin(tx, adminId);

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
  async disable(actor: StaffPrincipal, adminId: string, meta: ClientMeta) {
    this.assertNotSelf(actor, adminId);
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.adminAccount.findUnique({ where: { id: adminId } });
      if (!target) throw new AdminError(AdminErrorCode.NOT_FOUND);
      if (target.role === RoleName.ADMIN && target.status === AdminStatus.ACTIVE)
        await this.assertOtherActiveAdmin(tx, adminId);

      const updated = await tx.adminAccount.update({
        where: { id: adminId },
        data: { status: AdminStatus.DISABLED },
      });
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

  async enable(actor: StaffPrincipal, adminId: string, meta: ClientMeta) {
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
  async resetTotp(actor: StaffPrincipal, adminId: string, meta: ClientMeta) {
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

  /** A mail failure must not undo the account: the temporary password is also returned to the inviter. */
  private async sendInvite(to: string, role: RoleName, temporaryPassword: string): Promise<boolean> {
    try {
      const base = this.config.getOrThrow<string>('publicWebUrl');
      await this.email.send('admin-invite', to, { role, temporaryPassword, signInUrl: `${base}/admin` });
      return true;
    } catch (err) {
      this.logger.warn(`admin_invite_not_queued reason=${err instanceof Error ? err.message : 'unknown'}`);
      return false;
    }
  }

  private assertNotSelf(actor: StaffPrincipal, adminId: string): void {
    if (actor.id === adminId) throw new AdminError(AdminErrorCode.SELF_CHANGE);
  }

  private async assertOtherActiveAdmin(
    tx: Pick<PrismaService, 'adminAccount'>,
    adminId: string,
  ): Promise<void> {
    const others = await tx.adminAccount.count({
      where: { role: RoleName.ADMIN, status: AdminStatus.ACTIVE, id: { not: adminId } },
    });
    if (others === 0) throw new AdminError(AdminErrorCode.LAST_ADMIN);
  }
}
