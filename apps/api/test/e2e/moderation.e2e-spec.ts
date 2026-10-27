import { signInAdmin } from './support/accounts';
import { bootApp, type E2eApp } from './support/app';
import { createActiveMember } from './support/onboarding';

const QUEUE = `query($input: AdminReportQueueInput!) { adminReportQueue(input: $input) { data { id status reporterId reportedId reasons } } }`;
const RESOLVE = `mutation($input: AdminResolveReportInput!) { adminResolveReport(input: $input) { report { id status resolution } } }`;
const REPORT = `mutation($input: ReportUserInput!) { reportUser(input: $input) { ok } }`;

// Hanoi, away from the other spec files' cities.
const HANOI = { lat: 21.0278, lng: 105.8342 };

describe('e2e: an admin decides a report (ENG-457)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('finds a member report in the queue and warns the reported member', async () => {
    const { client: admin } = await signInAdmin(app);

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

  it('refuses a member token on the report queue', async () => {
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
