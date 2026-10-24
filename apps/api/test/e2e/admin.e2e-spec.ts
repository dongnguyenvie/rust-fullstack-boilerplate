import { createGuardrails, generateSync } from 'otplib';
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } from './env';
import { bootApp, type E2eApp } from './support/app';
import { createActiveMember, newClient } from './support/members';

const SIGN_IN = `mutation($input: AdminSignInInput!) { adminSignIn(input: $input) { challengeId totpRequired totpSetupRequired } }`;
const SETUP = `mutation($input: AdminSetupTotpInput!) { adminSetupTotp(input: $input) { secret otpauthUri } }`;
const CONFIRM = `mutation($input: AdminConfirmTotpInput!) { adminConfirmTotp(input: $input) { session { accessToken refreshToken recoveryCodes admin { email role totpEnabled } } } }`;
const VERIFY = `mutation($input: AdminVerifyTotpInput!) { adminVerifyTotp(input: $input) { session { accessToken refreshToken admin { email role totpEnabled } } } }`;
const QUEUE = `query($input: AdminReportQueueInput!) { adminReportQueue(input: $input) { data { id status reporterId reportedId reasons } } }`;
const RESOLVE = `mutation($input: AdminResolveReportInput!) { adminResolveReport(input: $input) { report { id status resolution } } }`;
const REPORT = `mutation($input: ReportUserInput!) { reportUser(input: $input) { ok } }`;

// Enrolled secrets are 10 bytes, under otplib's default 16-byte minimum (admin-totp.service.ts).
const totpCode = (secret: string) =>
  generateSync({ secret, guardrails: createGuardrails({ MIN_SECRET_BYTES: 10 }) });

// Hanoi, away from the other spec files' cities.
const HANOI = { lat: 21.0278, lng: 105.8342 };

describe('e2e: admin sign-in with TOTP and a moderation decision (ENG-457)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('enrols an authenticator on first sign-in, verifies it on the next, and decides a report', async () => {
    const admin = newClient(app);

    // First sign-in: the seeded admin has no authenticator yet (ACC-82).
    const first = (
      await admin.ok(SIGN_IN, { input: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD } })
    ).adminSignIn;
    expect(first).toMatchObject({ totpRequired: true, totpSetupRequired: true });
    expect(
      await newClient(app).errorCode(SIGN_IN, {
        input: { email: E2E_ADMIN_EMAIL, password: 'not-the-password-1' },
      }),
    ).not.toBeNull();

    const { secret } = (await admin.ok(SETUP, { input: { challengeId: first.challengeId } })).adminSetupTotp;
    const enrolled = (
      await admin.ok(CONFIRM, {
        input: { challengeId: first.challengeId, code: totpCode(secret) },
      })
    ).adminConfirmTotp.session;
    expect(enrolled.admin).toMatchObject({ email: E2E_ADMIN_EMAIL, totpEnabled: true });
    expect(enrolled.recoveryCodes.length).toBeGreaterThan(0);

    // Second sign-in goes to the verify step; a wrong code is refused, the right one opens a session.
    const second = (
      await admin.ok(SIGN_IN, { input: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD } })
    ).adminSignIn;
    expect(second).toMatchObject({ totpRequired: true, totpSetupRequired: false });
    const wrong = totpCode(secret) === '000000' ? '111111' : '000000';
    expect(
      await admin.errorCode(VERIFY, { input: { challengeId: second.challengeId, code: wrong } }),
    ).not.toBeNull();
    const session = (
      await admin.ok(VERIFY, {
        input: { challengeId: second.challengeId, code: totpCode(secret) },
      })
    ).adminVerifyTotp.session;
    admin.accessToken = session.accessToken;
    expect(await admin.errorCode(`query { adminMe { admin { email } } }`)).toBeNull();

    // A member reports another; the admin finds the report in the queue and decides it.
    const reporter = await createActiveMember(app, 'adm-reporter', {
      firstName: 'Nam',
      birthday: '1993-02-14',
      gender: 'MAN',
      interestedIn: ['WOMAN'],
      ...HANOI,
    });
    const reported = await createActiveMember(app, 'adm-reported', {
      firstName: 'Oanh',
      birthday: '1994-09-30',
      gender: 'WOMAN',
      interestedIn: ['MAN'],
      ...HANOI,
    });
    await reporter.client.ok(REPORT, {
      input: {
        userId: reported.client.userId,
        reason: 'INAPPROPRIATE_PHOTOS',
        context: 'PROFILE',
        details: 'e2e',
      },
    });

    const queue = (await admin.ok(QUEUE, { input: { status: 'OPEN', first: 50 } })).adminReportQueue
      .data as Array<{ id: string; reportedId: string }>;
    const report = queue.find((r) => r.reportedId === reported.client.userId);
    expect(report).toBeDefined();

    const decided = await admin.ok(RESOLVE, {
      input: {
        reportId: report!.id,
        decision: 'ACTION',
        action: { type: 'WARN', reason: 'Inappropriate photos' },
        note: 'Warned after reviewing the profile photos in the e2e run.',
      },
    });
    expect(decided.adminResolveReport.report).toMatchObject({ id: report!.id, status: 'ACTIONED' });

    const stored = await app.prisma.report.findUniqueOrThrow({ where: { id: report!.id } });
    expect(stored.status).toBe('ACTIONED');
    expect(stored.resolvedById).not.toBeNull();
    expect(
      await app.prisma.moderationAction.count({ where: { userId: reported.client.userId!, type: 'WARN' } }),
    ).toBe(1);
  });

  it('refuses a member token on admin operations', async () => {
    const member = await createActiveMember(app, 'adm-nobody', {
      firstName: 'Phuc',
      birthday: '1990-01-01',
      gender: 'MAN',
      interestedIn: ['WOMAN'],
      ...HANOI,
    });
    expect(await member.client.errorCode(QUEUE, { input: { first: 5 } })).not.toBeNull();
  });
});
