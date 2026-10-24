import { AdminErrorCode, AdminStatus, RoleName } from '@repo/core';
import {
  buildAdminAccount,
  createPrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminAuditAction } from '@core/audit/admin-audit-vocabulary';
import {
  ADMIN_LOCK_MS,
  ADMIN_MAX_FAILURES,
  ADMIN_RECOVERY_CODE_COUNT,
  ADMIN_SESSION_TTL_MS,
} from '../admin.constants';
import { AdminError } from '../admin.errors';

jest.mock('@core/crypto/aes-gcm.util', () => ({
  encryptString: (v: string) => `enc:${v}`,
  decryptString: (v: string) => v.replace(/^enc:/, ''),
}));

import { AdminAuthService, assertStrongPassword, hashPassword, permissionsOf } from './admin-auth.service';
import { createHash } from 'crypto';

const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const meta = { ip: '1.1.1.1', userAgent: 'ua' };
const PASSWORD = 'correct-horse-battery';

describe('AdminAuthService', () => {
  let prisma: PrismaMock;
  let service: AdminAuthService;
  let passwordHash: string;
  const audit = { record: jest.fn() };
  const totp = { generateSecret: jest.fn(), buildOtpauthUrl: jest.fn(), verifyTokenWithWindow: jest.fn() };
  // The challenge is a JWT in production; the fake keeps the claims readable and treats anything else as invalid.
  const jwt = {
    sign: jest.fn((claims: object, opts?: object) => `jwt:${JSON.stringify({ ...claims, opts })}`),
    verify: jest.fn((token: string) => {
      if (!token.startsWith('jwt:')) throw new Error('invalid');
      return JSON.parse(token.slice(4));
    }),
  };

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(() => {
    useFixedClock();
    prisma = createPrismaMock();
    service = new AdminAuthService(prisma, jwt as never, totp as never, audit as never);
    totp.verifyTokenWithWindow.mockReturnValue(true);
  });
  afterEach(useRealClock);

  const enrolled = (o = {}) =>
    buildAdminAccount({
      id: 'a1',
      role: RoleName.ADMIN,
      passwordHash,
      totpEnabledAt: TEST_NOW,
      totpSecretEnc: 'enc:SECRET',
      ...o,
    });
  const fresh = (o = {}) => buildAdminAccount({ id: 'a1', role: RoleName.ADMIN, passwordHash, ...o });
  const challenge = (purpose: 'verify' | 'enrol', sub = 'a1') => `jwt:${JSON.stringify({ sub, purpose })}`;
  const errOf = async (p: Promise<unknown>) => (await p.catch((e) => e)) as AdminError;
  const auditActions = () => audit.record.mock.calls.map((c) => c[0].action);

  describe('signIn (ACC-80..83)', () => {
    it('ACC-80: an enrolled admin gets a verify challenge, with no tokens yet', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled() as never);
      const res = await service.signIn(' A@B.co ', PASSWORD, meta);
      expect(prisma.adminAccount.findUnique).toHaveBeenCalledWith({ where: { email: 'a@b.co' } });
      expect(res).toMatchObject({ totpRequired: true, totpSetupRequired: false, mustChangePassword: false });
      expect(JSON.parse(res.challengeId.slice(4))).toMatchObject({ sub: 'a1', purpose: 'verify' });
      expect(res).not.toHaveProperty('accessToken');
    });

    it('ACC-81: an admin without an authenticator gets an enrol challenge', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(fresh() as never);
      const res = await service.signIn('a@b.co', PASSWORD, meta);
      expect(res.totpSetupRequired).toBe(true);
      expect(JSON.parse(res.challengeId.slice(4)).purpose).toBe('enrol');
    });

    it('ADM-20: a temporary password is reported', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled({ mustChangePassword: true }) as never);
      expect((await service.signIn('a@b.co', PASSWORD, meta)).mustChangePassword).toBe(true);
    });

    it('ACC-80: an unknown email gives INVALID_CREDENTIALS and an audit entry without an entity', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      expect((await errOf(service.signIn('x@b.co', 'whatever-password', meta))).code).toBe(
        AdminErrorCode.INVALID_CREDENTIALS,
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.ADMIN_SIGN_IN_FAILED,
          entityId: null,
          after: { reason: 'unknown_account' },
        }),
      );
    });

    it('ACC-80: a disabled admin looks the same as an unknown one to the caller', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled({ status: AdminStatus.DISABLED }) as never);
      expect((await errOf(service.signIn('a@b.co', PASSWORD, meta))).code).toBe(
        AdminErrorCode.INVALID_CREDENTIALS,
      );
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ after: { reason: 'disabled' } }));
    });

    it('ACC-83: a wrong password counts a failure and is audited', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled() as never);
      expect((await errOf(service.signIn('a@b.co', 'wrong-password-123', meta))).code).toBe(
        AdminErrorCode.INVALID_CREDENTIALS,
      );
      expect(prisma.adminAccount.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { failedAttempts: 1, failedWindowStart: TEST_NOW, lockedUntil: null },
      });
      expect(auditActions()).toEqual([AdminAuditAction.ADMIN_SIGN_IN_FAILED]);
    });

    it('ACC-83: the failure that reaches the limit locks the account and resets the counter', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(
        enrolled({
          failedAttempts: ADMIN_MAX_FAILURES - 1,
          failedWindowStart: new Date(TEST_NOW.getTime() - 60_000),
        }) as never,
      );
      const err = await errOf(service.signIn('a@b.co', 'wrong-password-123', meta));
      const until = new Date(TEST_NOW.getTime() + ADMIN_LOCK_MS);
      expect(err.code).toBe(AdminErrorCode.ADMIN_LOCKED);
      expect(err.getResponse()).toMatchObject({ until: until.toISOString() });
      expect(prisma.adminAccount.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { failedAttempts: 0, failedWindowStart: null, lockedUntil: until },
      });
      expect(auditActions()).toEqual([AdminAuditAction.ADMIN_LOCKED]);
    });

    it('ACC-83: failures older than the window start a new count', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(
        enrolled({
          failedAttempts: ADMIN_MAX_FAILURES - 1,
          failedWindowStart: new Date(TEST_NOW.getTime() - 16 * 60_000),
        }) as never,
      );
      expect((await errOf(service.signIn('a@b.co', 'wrong-password-123', meta))).code).toBe(
        AdminErrorCode.INVALID_CREDENTIALS,
      );
      expect(prisma.adminAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ failedAttempts: 1 }) }),
      );
    });

    it('ACC-83: a locked account is refused even with the right password', async () => {
      const lockedUntil = new Date(TEST_NOW.getTime() + 60_000);
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled({ lockedUntil }) as never);
      const err = await errOf(service.signIn('a@b.co', PASSWORD, meta));
      expect(err.code).toBe(AdminErrorCode.ADMIN_LOCKED);
      expect(err.getResponse()).toMatchObject({ until: lockedUntil.toISOString() });
    });

    it('ACC-83: an expired lock no longer blocks', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(
        enrolled({ lockedUntil: new Date(TEST_NOW.getTime() - 1) }) as never,
      );
      await expect(service.signIn('a@b.co', PASSWORD, meta)).resolves.toMatchObject({ totpRequired: true });
    });
  });

  describe('verifyTotp (ACC-82)', () => {
    beforeEach(() => {
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled() as never);
      prisma.adminSession.create.mockImplementation((async ({ data }: { data: object }) => ({
        id: 'sess1',
        ...data,
      })) as never);
      prisma.adminRecoveryCode.updateMany.mockResolvedValue({ count: 0 });
    });

    it('starts a session: access token, refresh token stored hashed, absolute expiry, sign-in audit', async () => {
      const res = await service.verifyTotp(challenge('verify'), ' 123456 ', meta);
      expect(totp.verifyTokenWithWindow).toHaveBeenCalledWith('SECRET', '123456');
      expect(res.refreshToken).toEqual(expect.any(String));
      expect(res.refreshTokenExpiresAt).toEqual(new Date(TEST_NOW.getTime() + ADMIN_SESSION_TTL_MS));
      expect(res.admin).toMatchObject({ id: 'a1', totpEnabled: true });
      const data = (prisma.adminSession.create.mock.calls[0]![0] as { data: { refreshTokenHash: string } })
        .data;
      expect(data.refreshTokenHash).toBe(sha(res.refreshToken));
      expect(jwt.sign).toHaveBeenCalledWith({ sub: 'a1', sid: 'sess1', typ: 'admin' }, { expiresIn: 900 });
      expect(auditActions()).toEqual([AdminAuditAction.ADMIN_SIGN_IN]);
      expect(prisma.adminAccount.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { lastSignInAt: TEST_NOW, failedAttempts: 0, failedWindowStart: null, lockedUntil: null },
      });
    });

    it('ACC-82: a wrong code is INVALID_TOTP and counts a failure', async () => {
      totp.verifyTokenWithWindow.mockReturnValue(false);
      expect((await errOf(service.verifyTotp(challenge('verify'), '000000', meta))).code).toBe(
        AdminErrorCode.INVALID_TOTP,
      );
      expect(prisma.adminSession.create).not.toHaveBeenCalled();
      expect(auditActions()).toEqual([AdminAuditAction.ADMIN_SIGN_IN_FAILED]);
    });

    it('ACC-82: a code that is not 6 digits is never checked against the secret', async () => {
      expect((await errOf(service.verifyTotp(challenge('verify'), 'abcdef', meta))).code).toBe(
        AdminErrorCode.INVALID_TOTP,
      );
      expect(totp.verifyTokenWithWindow).not.toHaveBeenCalled();
    });

    it('ACC-85: an unused recovery code signs in and is burned (single use)', async () => {
      totp.verifyTokenWithWindow.mockReturnValue(false);
      prisma.adminRecoveryCode.updateMany.mockResolvedValue({ count: 1 });
      await expect(service.verifyTotp(challenge('verify'), 'ABCDE-12345', meta)).resolves.toHaveProperty(
        'accessToken',
      );
      expect(prisma.adminRecoveryCode.updateMany).toHaveBeenCalledWith({
        where: { adminId: 'a1', codeHash: sha('abcde12345'), usedAt: null },
        data: { usedAt: TEST_NOW },
      });
    });

    it('ACC-85: a used recovery code is rejected', async () => {
      totp.verifyTokenWithWindow.mockReturnValue(false);
      expect((await errOf(service.verifyTotp(challenge('verify'), 'ABCDE-12345', meta))).code).toBe(
        AdminErrorCode.INVALID_TOTP,
      );
    });

    it('ACC-83: repeated wrong codes lock the account', async () => {
      totp.verifyTokenWithWindow.mockReturnValue(false);
      prisma.adminAccount.findUnique.mockResolvedValue(
        enrolled({ failedAttempts: ADMIN_MAX_FAILURES - 1, failedWindowStart: TEST_NOW }) as never,
      );
      expect((await errOf(service.verifyTotp(challenge('verify'), '000000', meta))).code).toBe(
        AdminErrorCode.ADMIN_LOCKED,
      );
    });

    it('a locked account cannot verify', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(
        enrolled({ lockedUntil: new Date(TEST_NOW.getTime() + 1000) }) as never,
      );
      expect((await errOf(service.verifyTotp(challenge('verify'), '123456', meta))).code).toBe(
        AdminErrorCode.ADMIN_LOCKED,
      );
    });

    it.each([
      ['an invalid or expired challenge', 'garbage'],
      ['an enrol challenge on the verify step', challenge('enrol')],
    ])('ACC-80: %s is CHALLENGE_EXPIRED', async (_n, token) => {
      expect((await errOf(service.verifyTotp(token, '123456', meta))).code).toBe(
        AdminErrorCode.CHALLENGE_EXPIRED,
      );
    });

    it('CHALLENGE_EXPIRED when the admin was disabled or deleted after the first step', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled({ status: AdminStatus.DISABLED }) as never);
      expect((await errOf(service.verifyTotp(challenge('verify'), '123456', meta))).code).toBe(
        AdminErrorCode.CHALLENGE_EXPIRED,
      );
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      expect((await errOf(service.verifyTotp(challenge('verify'), '123456', meta))).code).toBe(
        AdminErrorCode.CHALLENGE_EXPIRED,
      );
    });
  });

  describe('TOTP enrolment (ACC-81)', () => {
    it('setup stores an encrypted pending secret and returns the otpauth URI', async () => {
      prisma.adminAccount.findUnique.mockResolvedValue(fresh() as never);
      totp.generateSecret.mockReturnValue('NEWSECRET');
      totp.buildOtpauthUrl.mockReturnValue('otpauth://x');
      await expect(service.totpSetup(challenge('enrol'))).resolves.toEqual({
        otpauthUri: 'otpauth://x',
        secret: 'NEWSECRET',
      });
      expect(prisma.adminAccount.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { totpPendingEnc: 'enc:NEWSECRET' },
      });
    });

    it('setup needs an enrol challenge, and refuses an already enrolled admin', async () => {
      expect((await errOf(service.totpSetup(challenge('verify')))).code).toBe(
        AdminErrorCode.CHALLENGE_EXPIRED,
      );
      prisma.adminAccount.findUnique.mockResolvedValue(enrolled() as never);
      expect((await errOf(service.totpSetup(challenge('enrol')))).code).toBe(
        AdminErrorCode.TOTP_ALREADY_ENROLLED,
      );
    });

    describe('confirm', () => {
      beforeEach(() => {
        prisma.adminAccount.findUnique.mockResolvedValue(fresh({ totpPendingEnc: 'enc:PENDING' }) as never);
        prisma.adminAccount.update.mockResolvedValue(enrolled() as never);
        prisma.adminSession.create.mockResolvedValue({ id: 'sess1' } as never);
      });

      it('activates the secret, stores hashed recovery codes, audits, and signs the admin in', async () => {
        const res = await service.totpConfirm(challenge('enrol'), '123456', meta);
        expect(totp.verifyTokenWithWindow).toHaveBeenCalledWith('PENDING', '123456');
        expect(res.recoveryCodes).toHaveLength(ADMIN_RECOVERY_CODE_COUNT);
        expect(new Set(res.recoveryCodes).size).toBe(ADMIN_RECOVERY_CODE_COUNT);
        const { data } = prisma.adminRecoveryCode.createMany.mock.calls[0]![0] as {
          data: { codeHash: string }[];
        };
        expect(data.map((d) => d.codeHash)).toEqual(res.recoveryCodes.map((c) => sha(c.replace('-', ''))));
        expect(prisma.adminAccount.update).toHaveBeenCalledWith({
          where: { id: 'a1' },
          data: { totpSecretEnc: 'enc:PENDING', totpPendingEnc: null, totpEnabledAt: TEST_NOW },
        });
        expect(auditActions()).toEqual([
          AdminAuditAction.ADMIN_TOTP_ENROLLED,
          AdminAuditAction.ADMIN_SIGN_IN,
        ]);
        expect(res).toHaveProperty('accessToken');
      });

      it('a wrong code is INVALID_TOTP and activates nothing', async () => {
        totp.verifyTokenWithWindow.mockReturnValue(false);
        expect((await errOf(service.totpConfirm(challenge('enrol'), '000000', meta))).code).toBe(
          AdminErrorCode.INVALID_TOTP,
        );
        expect(prisma.adminRecoveryCode.createMany).not.toHaveBeenCalled();
      });

      it('TOTP_ALREADY_ENROLLED for an enrolled admin; CHALLENGE_EXPIRED when setup never ran', async () => {
        prisma.adminAccount.findUnique.mockResolvedValue(enrolled() as never);
        expect((await errOf(service.totpConfirm(challenge('enrol'), '123456', meta))).code).toBe(
          AdminErrorCode.TOTP_ALREADY_ENROLLED,
        );
        prisma.adminAccount.findUnique.mockResolvedValue(fresh({ totpPendingEnc: null }) as never);
        expect((await errOf(service.totpConfirm(challenge('enrol'), '123456', meta))).code).toBe(
          AdminErrorCode.CHALLENGE_EXPIRED,
        );
      });
    });
  });

  describe('refresh (ACC-84)', () => {
    const session = (o = {}) => ({
      id: 'sess1',
      adminId: 'a1',
      refreshTokenHash: sha('tok'),
      previousRefreshTokenHash: null,
      revokedAt: null,
      expiresAt: new Date(TEST_NOW.getTime() + 3600_000),
      admin: enrolled(),
      ...o,
    });

    it('rotates the token and keeps the session end where it was', async () => {
      const s = session();
      prisma.adminSession.findFirst.mockResolvedValue(s as never);
      prisma.adminSession.updateMany.mockResolvedValue({ count: 1 });
      const res = await service.refresh('tok', meta);
      expect(res.refreshToken).not.toBe('tok');
      expect(res.refreshTokenExpiresAt).toBe(s.expiresAt);
      const { data } = prisma.adminSession.updateMany.mock.calls[0]![0] as { data: Record<string, unknown> };
      expect(data).toMatchObject({
        previousRefreshTokenHash: sha('tok'),
        refreshTokenHash: sha(res.refreshToken),
      });
      expect(data).not.toHaveProperty('expiresAt');
    });

    it('a reused (rotated) token revokes the session', async () => {
      prisma.adminSession.findFirst.mockResolvedValue(
        session({ refreshTokenHash: sha('newer'), previousRefreshTokenHash: sha('tok') }) as never,
      );
      expect((await errOf(service.refresh('tok', meta))).code).toBe(AdminErrorCode.SESSION_REVOKED);
      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { id: 'sess1', revokedAt: null },
        data: { revokedAt: TEST_NOW },
      });
    });

    it.each([
      ['unknown', null],
      ['revoked', session({ revokedAt: TEST_NOW })],
      ['expired', session({ expiresAt: new Date(TEST_NOW.getTime() - 1) })],
      ['of a disabled admin', session({ admin: enrolled({ status: AdminStatus.DISABLED }) })],
    ])('a %s session is SESSION_REVOKED', async (_n, row) => {
      prisma.adminSession.findFirst.mockResolvedValue(row as never);
      expect((await errOf(service.refresh('tok', meta))).code).toBe(AdminErrorCode.SESSION_REVOKED);
    });

    it('losing a concurrent rotation is SESSION_REVOKED', async () => {
      prisma.adminSession.findFirst.mockResolvedValue(session() as never);
      prisma.adminSession.updateMany.mockResolvedValue({ count: 0 });
      expect((await errOf(service.refresh('tok', meta))).code).toBe(AdminErrorCode.SESSION_REVOKED);
    });
  });

  describe('sessions and principal', () => {
    it('signOut revokes the session and audits it', async () => {
      await service.signOut({ id: 'a1', sessionId: 'sess1' } as StaffPrincipal, meta);
      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { id: 'sess1', revokedAt: null },
        data: { revokedAt: TEST_NOW },
      });
      expect(auditActions()).toEqual([AdminAuditAction.ADMIN_SIGN_OUT]);
    });

    it('revokeAllSessions revokes every live session of the admin', async () => {
      await service.revokeAllSessions('a1');
      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { adminId: 'a1', revokedAt: null },
        data: { revokedAt: TEST_NOW },
      });
    });

    it("ADM-2: principal() resolves a live session of an active, enrolled admin with the role's permissions", async () => {
      prisma.adminSession.findFirst.mockResolvedValue({
        admin: enrolled({ mustChangePassword: true }),
      } as never);
      const p = await service.principal('a1', 'sess1');
      expect(p).toMatchObject({
        id: 'a1',
        sessionId: 'sess1',
        role: RoleName.ADMIN,
        mustChangePassword: true,
      });
      expect(p!.permissions).toEqual(permissionsOf(RoleName.ADMIN));
      expect(prisma.adminSession.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'sess1',
          adminId: 'a1',
          revokedAt: null,
          expiresAt: { gt: TEST_NOW },
          admin: { status: AdminStatus.ACTIVE },
        },
        include: { admin: true },
      });
    });

    it('ADM-2: no live session, or an admin that never finished enrolment, gives null', async () => {
      prisma.adminSession.findFirst.mockResolvedValue(null);
      await expect(service.principal('a1', 's')).resolves.toBeNull();
      prisma.adminSession.findFirst.mockResolvedValue({ admin: fresh() } as never);
      await expect(service.principal('a1', 's')).resolves.toBeNull();
    });

    it('me() returns role and permissions for the UI', async () => {
      prisma.adminAccount.findUniqueOrThrow.mockResolvedValue(enrolled() as never);
      await expect(service.me('a1')).resolves.toMatchObject({
        role: RoleName.ADMIN,
        totpEnabled: true,
        permissions: permissionsOf(RoleName.ADMIN),
      });
    });
  });

  describe('changePassword', () => {
    const principal = { id: 'a1', sessionId: 'sess1' } as StaffPrincipal;
    beforeEach(() =>
      prisma.adminAccount.findUniqueOrThrow.mockResolvedValue(
        enrolled({ mustChangePassword: true }) as never,
      ),
    );

    it('ADM-20: sets the new password, clears the temporary flag, ends the other sessions and audits', async () => {
      await service.changePassword(principal, PASSWORD, 'a-brand-new-password', meta);
      const { data } = prisma.adminAccount.update.mock.calls[0]![0] as {
        data: { passwordHash: string; mustChangePassword: boolean };
      };
      expect(data.mustChangePassword).toBe(false);
      expect(data.passwordHash).toMatch(/^\$argon2id\$/);
      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { adminId: 'a1', revokedAt: null, id: { not: 'sess1' } },
        data: { revokedAt: TEST_NOW },
      });
      expect(auditActions()).toEqual([AdminAuditAction.ADMIN_PASSWORD_CHANGE]);
    });

    it('a wrong current password is INVALID_CREDENTIALS and counts a failure', async () => {
      expect(
        (await errOf(service.changePassword(principal, 'not-the-password!', 'a-brand-new-password', meta)))
          .code,
      ).toBe(AdminErrorCode.INVALID_CREDENTIALS);
      expect(prisma.adminAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ failedAttempts: 1 }) }),
      );
    });

    it('a short new password is WEAK_PASSWORD and nothing changes', async () => {
      expect((await errOf(service.changePassword(principal, PASSWORD, 'short', meta))).code).toBe(
        AdminErrorCode.WEAK_PASSWORD,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  it('assertStrongPassword requires the minimum length', () => {
    expect(() => assertStrongPassword('x'.repeat(11))).toThrow(AdminErrorCode.WEAK_PASSWORD);
    expect(() => assertStrongPassword('x'.repeat(12))).not.toThrow();
  });
});
