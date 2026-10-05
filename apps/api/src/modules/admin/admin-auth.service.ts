import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { PermissionKey, ROLE_PERMISSIONS, RoleName, AdminErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { decryptString, encryptString } from '@core/crypto/aes-gcm.util';
import { AdminTotpHelper } from './admin-totp.helper';
import type { ClientMeta } from '../auth/services/session.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from './admin-audit-vocabulary';
import { AdminError } from './admin.errors';
import {
  ADMIN_ACCESS_TTL_S,
  ADMIN_CHALLENGE_AUDIENCE,
  ADMIN_CHALLENGE_TTL_S,
  ADMIN_FAILURE_WINDOW_MS,
  ADMIN_LOCK_MS,
  ADMIN_MAX_FAILURES,
  ADMIN_PASSWORD_MIN_LENGTH,
  ADMIN_RECOVERY_CODE_COUNT,
  ADMIN_SESSION_TTL_MS,
  AdminStatus,
} from './admin.constants';

type AdminRow = NonNullable<Awaited<ReturnType<PrismaService['adminAccount']['findUnique']>>>;
type ChallengePurpose = 'verify' | 'enrol';

export interface AdminTokenClaims {
  sub: string;
  sid: string;
  typ: 'admin';
}

/** What `req.user` holds on an admin route (also what `PermissionsGuard` reads). */
export interface AdminPrincipal {
  id: string;
  email: string;
  role: RoleName;
  sessionId: string;
  permissions: PermissionKey[];
  privileges: number[];
  roleIds: string[];
  /** Temporary password still in use: only `ADMIN_PASSWORD_CHANGE_OPERATIONS` are allowed (ADM-20). */
  mustChangePassword: boolean;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export function permissionsOf(role: string): PermissionKey[] {
  return ROLE_PERMISSIONS[role as RoleName] ?? [];
}

export function toAdminMe(admin: AdminRow) {
  return {
    id: admin.id,
    email: admin.email,
    role: admin.role,
    permissions: permissionsOf(admin.role),
    totpEnabled: admin.totpEnabledAt !== null,
    mustChangePassword: admin.mustChangePassword,
  };
}

/** Admin sign-in (email + password + TOTP), sessions and password changes (ACC-80..85). */
@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);
  /** Verified against when the email is unknown, so the response time does not reveal it. */
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly totp: AdminTotpHelper,
    private readonly audit: AdminAuditService,
  ) {}

  async signIn(email: string, password: string, meta: ClientMeta) {
    const admin = await this.prisma.adminAccount.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!admin || admin.status !== AdminStatus.ACTIVE) {
      await argon2.verify(await this.getDummyHash(), password).catch(() => false);
      await this.audit.record({
        action: AdminAuditAction.ADMIN_SIGN_IN_FAILED,
        entityType: AdminAuditEntity.ADMIN_ACCOUNT,
        entityId: admin?.id ?? null,
        after: { reason: admin ? 'disabled' : 'unknown_account' },
        actorIp: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new AdminError(AdminErrorCode.INVALID_CREDENTIALS);
    }
    this.assertNotLocked(admin);

    if (!(await argon2.verify(admin.passwordHash, password).catch(() => false))) {
      await this.registerFailure(admin, 'password', meta);
    }

    const enrolled = admin.totpEnabledAt !== null && admin.totpSecretEnc !== null;
    return {
      totpRequired: true,
      totpSetupRequired: !enrolled,
      mustChangePassword: admin.mustChangePassword,
      challengeId: this.signChallenge(admin.id, enrolled ? 'verify' : 'enrol'),
    };
  }

  /** Second step for an enrolled admin: authenticator code or one recovery code. */
  async verifyTotp(challengeId: string, code: string, meta: ClientMeta) {
    const admin = await this.adminForChallenge(challengeId, 'verify');
    this.assertNotLocked(admin);

    const ok = (await this.checkTotp(admin, code)) || (await this.useRecoveryCode(admin.id, code));
    if (!ok) await this.registerFailure(admin, 'totp', meta);

    return this.startSession(admin, meta);
  }

  /** First sign-in: a fresh secret and its otpauth URI. Not active until adminTotpConfirm. */
  async totpSetup(challengeId: string) {
    const admin = await this.adminForChallenge(challengeId, 'enrol');
    if (admin.totpEnabledAt) throw new AdminError(AdminErrorCode.TOTP_ALREADY_ENROLLED);

    const secret = this.totp.generateSecret();
    await this.prisma.adminAccount.update({ where: { id: admin.id }, data: { totpPendingEnc: encryptString(secret) } });
    return { otpauthUri: this.totp.buildOtpauthUrl(secret, admin.email), secret };
  }

  /** Activates the authenticator, issues the recovery codes (shown once) and the first session. */
  async totpConfirm(challengeId: string, code: string, meta: ClientMeta) {
    const admin = await this.adminForChallenge(challengeId, 'enrol');
    this.assertNotLocked(admin);
    if (admin.totpEnabledAt) throw new AdminError(AdminErrorCode.TOTP_ALREADY_ENROLLED);
    if (!admin.totpPendingEnc) throw new AdminError(AdminErrorCode.CHALLENGE_EXPIRED);

    const secret = decryptString(admin.totpPendingEnc);
    if (!this.totp.verifyTokenWithWindow(secret, code.trim())) await this.registerFailure(admin, 'totp', meta);

    const recoveryCodes = Array.from({ length: ADMIN_RECOVERY_CODE_COUNT }, () => this.newRecoveryCode());
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.adminRecoveryCode.deleteMany({ where: { adminId: admin.id } });
      await tx.adminRecoveryCode.createMany({
        data: recoveryCodes.map((c) => ({ adminId: admin.id, codeHash: sha256(normaliseRecoveryCode(c)) })),
      });
      const row = await tx.adminAccount.update({
        where: { id: admin.id },
        data: { totpSecretEnc: encryptString(secret), totpPendingEnc: null, totpEnabledAt: new Date() },
      });
      await this.audit.record(
        {
          actorId: admin.id,
          action: AdminAuditAction.ADMIN_TOTP_ENROLLED,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: admin.id,
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return row;
    });

    return { ...(await this.startSession(updated, meta)), recoveryCodes };
  }

  /** Rotates the refresh token. The session end stays where it was (ACC-84); a reused token revokes it. */
  async refresh(refreshToken: string, meta: ClientMeta) {
    const hash = sha256(refreshToken);
    const session = await this.prisma.adminSession.findFirst({
      where: { OR: [{ refreshTokenHash: hash }, { previousRefreshTokenHash: hash }] },
      include: { admin: true },
    });
    if (!session) throw new AdminError(AdminErrorCode.SESSION_REVOKED);
    if (session.refreshTokenHash !== hash) {
      await this.revokeSession(session.id);
      throw new AdminError(AdminErrorCode.SESSION_REVOKED);
    }
    const now = new Date();
    if (session.revokedAt || session.expiresAt <= now || session.admin.status !== AdminStatus.ACTIVE) {
      throw new AdminError(AdminErrorCode.SESSION_REVOKED);
    }

    const next = randomBytes(32).toString('base64url');
    const rotated = await this.prisma.adminSession.updateMany({
      where: { id: session.id, refreshTokenHash: hash, revokedAt: null },
      data: {
        previousRefreshTokenHash: hash,
        refreshTokenHash: sha256(next),
        lastUsedAt: now,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    if (rotated.count !== 1) throw new AdminError(AdminErrorCode.SESSION_REVOKED);

    return {
      ...this.signAccess(session.adminId, session.id),
      refreshToken: next,
      refreshTokenExpiresAt: session.expiresAt,
      admin: toAdminMe(session.admin),
    };
  }

  async signOut(principal: AdminPrincipal, meta: ClientMeta): Promise<void> {
    await this.revokeSession(principal.sessionId);
    await this.audit.record({
      actorId: principal.id,
      action: AdminAuditAction.ADMIN_SIGN_OUT,
      entityType: AdminAuditEntity.ADMIN_ACCOUNT,
      entityId: principal.id,
      actorIp: meta.ip,
      userAgent: meta.userAgent,
    });
  }

  async me(adminId: string) {
    const admin = await this.prisma.adminAccount.findUniqueOrThrow({ where: { id: adminId } });
    return toAdminMe(admin);
  }

  /** Changing the password ends every other session of the admin. */
  async changePassword(principal: AdminPrincipal, currentPassword: string, newPassword: string, meta: ClientMeta) {
    const admin = await this.prisma.adminAccount.findUniqueOrThrow({ where: { id: principal.id } });
    if (!(await argon2.verify(admin.passwordHash, currentPassword).catch(() => false))) {
      await this.registerFailure(admin, 'password', meta);
    }
    assertStrongPassword(newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.adminAccount.update({
        where: { id: admin.id },
        data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
      });
      await tx.adminSession.updateMany({
        where: { adminId: admin.id, revokedAt: null, id: { not: principal.sessionId } },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(
        {
          actorId: admin.id,
          action: AdminAuditAction.ADMIN_PASSWORD_CHANGE,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: admin.id,
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
  }

  /** Resolves a verified token to a live principal (active admin, live session), or null. */
  async principal(adminId: string, sessionId: string): Promise<AdminPrincipal | null> {
    const session = await this.prisma.adminSession.findFirst({
      where: { id: sessionId, adminId, revokedAt: null, expiresAt: { gt: new Date() }, admin: { status: AdminStatus.ACTIVE } },
      include: { admin: true },
    });
    if (!session || !session.admin.totpEnabledAt) return null;
    const { admin } = session;
    return {
      id: admin.id,
      email: admin.email,
      role: admin.role as RoleName,
      sessionId,
      permissions: permissionsOf(admin.role),
      privileges: [],
      roleIds: [],
      mustChangePassword: admin.mustChangePassword,
    };
  }

  async revokeAllSessions(adminId: string, tx: Pick<PrismaService, 'adminSession'> = this.prisma): Promise<void> {
    await tx.adminSession.updateMany({ where: { adminId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private revokeSession(sessionId: string) {
    return this.prisma.adminSession.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async startSession(admin: AdminRow, meta: ClientMeta) {
    const now = new Date();
    const refreshToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TTL_MS);
    const session = await this.prisma.$transaction(async (tx) => {
      await tx.adminAccount.update({
        where: { id: admin.id },
        data: { lastSignInAt: now, failedAttempts: 0, failedWindowStart: null, lockedUntil: null },
      });
      const created = await tx.adminSession.create({
        data: { adminId: admin.id, refreshTokenHash: sha256(refreshToken), expiresAt, ip: meta.ip, userAgent: meta.userAgent },
      });
      await this.audit.record(
        {
          actorId: admin.id,
          action: AdminAuditAction.ADMIN_SIGN_IN,
          entityType: AdminAuditEntity.ADMIN_ACCOUNT,
          entityId: admin.id,
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return created;
    });

    return {
      ...this.signAccess(admin.id, session.id),
      refreshToken,
      refreshTokenExpiresAt: expiresAt,
      admin: toAdminMe(admin),
    };
  }

  private signAccess(adminId: string, sessionId: string) {
    const claims: AdminTokenClaims = { sub: adminId, sid: sessionId, typ: 'admin' };
    return {
      accessToken: this.jwt.sign(claims, { expiresIn: ADMIN_ACCESS_TTL_S }),
      accessTokenExpiresAt: new Date(Date.now() + ADMIN_ACCESS_TTL_S * 1000),
    };
  }

  private signChallenge(adminId: string, purpose: ChallengePurpose): string {
    return this.jwt.sign({ sub: adminId, purpose }, { audience: ADMIN_CHALLENGE_AUDIENCE, expiresIn: ADMIN_CHALLENGE_TTL_S });
  }

  private async adminForChallenge(challengeId: string, purpose: ChallengePurpose): Promise<AdminRow> {
    let claims: { sub: string; purpose: ChallengePurpose };
    try {
      claims = this.jwt.verify(challengeId, { audience: ADMIN_CHALLENGE_AUDIENCE, algorithms: ['RS256'] });
    } catch {
      throw new AdminError(AdminErrorCode.CHALLENGE_EXPIRED);
    }
    if (claims.purpose !== purpose) throw new AdminError(AdminErrorCode.CHALLENGE_EXPIRED);
    const admin = await this.prisma.adminAccount.findUnique({ where: { id: claims.sub } });
    if (!admin || admin.status !== AdminStatus.ACTIVE) throw new AdminError(AdminErrorCode.CHALLENGE_EXPIRED);
    return admin;
  }

  private async checkTotp(admin: AdminRow, code: string): Promise<boolean> {
    if (!admin.totpSecretEnc || !/^\d{6}$/.test(code.trim())) return false;
    return this.totp.verifyTokenWithWindow(decryptString(admin.totpSecretEnc), code.trim());
  }

  /** Single use: the update only matches while the code is unused. */
  private async useRecoveryCode(adminId: string, code: string): Promise<boolean> {
    const { count } = await this.prisma.adminRecoveryCode.updateMany({
      where: { adminId, codeHash: sha256(normaliseRecoveryCode(code)), usedAt: null },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }

  private assertNotLocked(admin: AdminRow): void {
    if (admin.lockedUntil && admin.lockedUntil > new Date()) {
      throw new AdminError(AdminErrorCode.ADMIN_LOCKED, { until: admin.lockedUntil.toISOString() });
    }
  }

  /** ACC-83: counts a failed password or TOTP, locks at the limit, and always throws. */
  private async registerFailure(admin: AdminRow, step: 'password' | 'totp', meta: ClientMeta): Promise<never> {
    const now = new Date();
    const inWindow = admin.failedWindowStart && now.getTime() - admin.failedWindowStart.getTime() < ADMIN_FAILURE_WINDOW_MS;
    const failed = inWindow ? admin.failedAttempts + 1 : 1;
    const locked = failed >= ADMIN_MAX_FAILURES;
    const lockedUntil = locked ? new Date(now.getTime() + ADMIN_LOCK_MS) : null;

    await this.prisma.adminAccount.update({
      where: { id: admin.id },
      data: {
        failedAttempts: locked ? 0 : failed,
        failedWindowStart: locked ? null : inWindow ? admin.failedWindowStart : now,
        lockedUntil,
      },
    });
    await this.audit.record({
      actorId: admin.id,
      action: locked ? AdminAuditAction.ADMIN_LOCKED : AdminAuditAction.ADMIN_SIGN_IN_FAILED,
      entityType: AdminAuditEntity.ADMIN_ACCOUNT,
      entityId: admin.id,
      after: { step, failedAttempts: failed },
      actorIp: meta.ip,
      userAgent: meta.userAgent,
    });
    if (locked) {
      this.logger.warn(`admin_locked adminId=${admin.id}`);
      throw new AdminError(AdminErrorCode.ADMIN_LOCKED, { until: lockedUntil!.toISOString() });
    }
    throw new AdminError(step === 'password' ? AdminErrorCode.INVALID_CREDENTIALS : AdminErrorCode.INVALID_TOTP);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hashPassword(randomBytes(16).toString('hex'));
    return this.dummyHash;
  }

  private newRecoveryCode(): string {
    const raw = randomBytes(5).toString('hex');
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  }
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export function assertStrongPassword(password: string): void {
  if (password.length < ADMIN_PASSWORD_MIN_LENGTH) throw new AdminError(AdminErrorCode.WEAK_PASSWORD);
}

function normaliseRecoveryCode(code: string): string {
  return code.replace(/[\s-]/g, '').toLowerCase();
}
