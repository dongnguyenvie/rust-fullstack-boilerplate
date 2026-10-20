import {
  MemberStatus,
  ModerationPriority,
  ReportContext,
  ReportReason,
  ReportResolution,
  SafetyErrorCode,
  UserFlagType,
} from '@repo/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Report } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { MatchEndedReason, MatchesService } from '@modules/matches';
import { ProfilesService } from '@modules/profiles';
import {
  buildMatch,
  buildUser,
  createEventsSpy,
  createPrismaMock,
  createTestingModule,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { SafetyService } from './safety.service';
import { SafetyBlockChecker } from './safety-block.checker';
import { SAFETY_EVENTS } from './safety.events';
import { RATE_LIMITS, UserFlagResolution } from './safety.constants';
import { ReportEvidenceService } from './services/report-evidence.service';
import { SafetyFlagsService } from './services/safety-flags.service';

const REPORTER = 'aaaaaaaa-0000-4000-8000-000000000001';
const TARGET = 'bbbbbbbb-0000-4000-8000-000000000002';

function buildReport(o: Partial<Report> = {}): Report {
  return {
    id: uuid(),
    reporterId: REPORTER,
    reportedId: TARGET,
    reasons: [ReportReason.SPAM_SCAM],
    details: null,
    context: ReportContext.PROFILE,
    conversationId: null,
    priority: ModerationPriority.NORMAL,
    isLowTrust: false,
    status: 'OPEN',
    resolution: null,
    resolvedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...o,
  } as Report;
}

describe('SafetyService', () => {
  let service: SafetyService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  const limiter = { consume: jest.fn(), retryAfter: jest.fn() };
  const matches = { endBetween: jest.fn() };
  const profiles = { publicProfiles: jest.fn() };
  const evidence = { snapshot: jest.fn(), toCreateData: jest.fn() };
  const flags = { raise: jest.fn(), resolve: jest.fn() };
  const checker = { isBlockedEitherWay: jest.fn(), blockedIds: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    events = createEventsSpy();
    const module = await createTestingModule(
      [SafetyService],
      [
        { token: PrismaService, useValue: prisma },
        { token: EventEmitter2, useValue: events },
        { token: RateLimiterService, useValue: limiter },
        { token: SafetyBlockChecker, useValue: checker },
        { token: ReportEvidenceService, useValue: evidence },
        { token: SafetyFlagsService, useValue: flags },
        { token: MatchesService, useValue: matches },
        { token: ProfilesService, useValue: profiles },
      ],
    );
    service = module.get(SafetyService);

    prisma.user.findUnique.mockResolvedValue(buildUser({ id: TARGET }));
    prisma.block.createMany.mockResolvedValue({ count: 1 });
    limiter.consume.mockResolvedValue(true);
    limiter.retryAfter.mockResolvedValue(3600);
    evidence.snapshot.mockResolvedValue({ profileSnapshot: null, chatSnapshot: null });
    evidence.toCreateData.mockImplementation((reportId: string) => ({ reportId }));
    prisma.report.findFirst.mockResolvedValue(null);
    prisma.report.create.mockImplementation((async ({ data }: { data: Partial<Report> }) =>
      buildReport(data)) as never);
    prisma.report.update.mockImplementation((async ({ data }: { data: Partial<Report> }) =>
      buildReport(data)) as never);
    prisma.report.count.mockResolvedValue(0);
    prisma.report.findMany.mockResolvedValue([]);
    prisma.userFlag.findFirst.mockResolvedValue(null);
  });

  afterEach(useRealClock);

  describe('block', () => {
    it('stores the block, ends the match with reason block and emits blocked (SAF-1, SAF-4)', async () => {
      await expect(service.block(REPORTER, TARGET)).resolves.toBe(true);
      expect(prisma.block.createMany).toHaveBeenCalledWith({
        data: [{ blockerId: REPORTER, blockedId: TARGET }],
        skipDuplicates: true,
      });
      expect(matches.endBetween).toHaveBeenCalledWith(REPORTER, TARGET, MatchEndedReason.BLOCK, REPORTER);
      expect(events.named(SAFETY_EVENTS.blocked)).toEqual([
        { event: SAFETY_EVENTS.blocked, payload: { blockerId: REPORTER, blockedId: TARGET } },
      ]);
    });

    it('blocking an already-blocked member succeeds without a second event (SAF-7)', async () => {
      prisma.block.createMany.mockResolvedValue({ count: 0 });
      await expect(service.block(REPORTER, TARGET)).resolves.toBe(true);
      expect(events.named(SAFETY_EVENTS.blocked)).toHaveLength(0);
    });

    it('refuses blocking yourself with INVALID_TARGET (SAF-7)', async () => {
      await expect(service.block(REPORTER, REPORTER)).rejects.toMatchObject({
        code: SafetyErrorCode.INVALID_TARGET,
      });
      expect(prisma.block.createMany).not.toHaveBeenCalled();
    });

    it('refuses an unknown or purged target with NOT_FOUND', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.block(REPORTER, TARGET)).rejects.toMatchObject({
        code: SafetyErrorCode.NOT_FOUND,
      });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ id: TARGET, purgedAt: new Date() }));
      await expect(service.block(REPORTER, TARGET)).rejects.toMatchObject({
        code: SafetyErrorCode.NOT_FOUND,
      });
    });

    it('has no unblock operation (SAF-6)', () => {
      expect((service as unknown as Record<string, unknown>).unblock).toBeUndefined();
    });

    it('delegates block lookups to the checker (SAF-2)', async () => {
      checker.isBlockedEitherWay.mockResolvedValue(true);
      checker.blockedIds.mockResolvedValue([TARGET]);
      await expect(service.isBlockedEitherWay(REPORTER, TARGET)).resolves.toBe(true);
      await expect(service.blockedIds(REPORTER)).resolves.toEqual([TARGET]);
    });
  });

  describe('report', () => {
    const input = { userId: TARGET, reason: ReportReason.SPAM_SCAM, context: ReportContext.PROFILE };

    it('stores a report with evidence, blocks the target and emits reported (SAF-10, SAF-14)', async () => {
      const snapshot = { profileSnapshot: { firstName: 'T' }, chatSnapshot: null };
      evidence.snapshot.mockResolvedValue(snapshot);
      await expect(service.report(REPORTER, input)).resolves.toBe(true);

      expect(evidence.snapshot).toHaveBeenCalledWith(TARGET, null);
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          reporterId: REPORTER,
          reportedId: TARGET,
          reasons: [ReportReason.SPAM_SCAM],
          priority: ModerationPriority.NORMAL,
          isLowTrust: false,
          conversationId: null,
        }),
      });
      expect(evidence.toCreateData).toHaveBeenCalledWith(expect.any(String), snapshot);
      expect(prisma.reportSnapshot.create).toHaveBeenCalled();
      expect(prisma.block.createMany).toHaveBeenCalled();
      expect(matches.endBetween).toHaveBeenCalledWith(REPORTER, TARGET, MatchEndedReason.BLOCK, REPORTER);
      expect(events.named(SAFETY_EVENTS.reported)[0]!.payload).toMatchObject({
        reporterId: REPORTER,
        reportedId: TARGET,
        reasons: [ReportReason.SPAM_SCAM],
      });
    });

    it('requires details for OTHER (DETAILS_REQUIRED)', async () => {
      await expect(
        service.report(REPORTER, { ...input, reason: ReportReason.OTHER, details: '   ' }),
      ).rejects.toMatchObject({ code: SafetyErrorCode.DETAILS_REQUIRED });
      await expect(
        service.report(REPORTER, { ...input, reason: ReportReason.OTHER, details: 'he asked for money' }),
      ).resolves.toBe(true);
    });

    it('refuses reporting yourself (INVALID_TARGET)', async () => {
      await expect(service.report(REPORTER, { ...input, userId: REPORTER })).rejects.toMatchObject({
        code: SafetyErrorCode.INVALID_TARGET,
      });
    });

    it('refuses an unknown target (NOT_FOUND)', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.report(REPORTER, input)).rejects.toMatchObject({
        code: SafetyErrorCode.NOT_FOUND,
      });
    });

    it('refuses the 11th report of the day with RATE_LIMITED and raises the cap event (SAF-15)', async () => {
      limiter.consume.mockResolvedValue(false);
      await expect(service.report(REPORTER, input)).rejects.toMatchObject({
        code: SafetyErrorCode.RATE_LIMITED,
        response: expect.objectContaining({ retryAfterSeconds: 3600 }),
      });
      expect(limiter.consume).toHaveBeenCalledWith(
        `safety:rl:report:${REPORTER}`,
        RATE_LIMITS.reportsPerDay,
        86400,
      );
      expect(events.named(SAFETY_EVENTS.capReached)[0]!.payload).toEqual({
        userId: REPORTER,
        cap: 'reports.perDay',
      });
      expect(prisma.report.create).not.toHaveBeenCalled();
    });

    it('refuses a conversation the pair does not share (NOT_FOUND)', async () => {
      prisma.conversationMember.findMany.mockResolvedValue([{ userId: REPORTER }] as never);
      await expect(
        service.report(REPORTER, { ...input, context: ReportContext.CHAT, conversationId: 'c1' }),
      ).rejects.toMatchObject({ code: SafetyErrorCode.NOT_FOUND });
    });

    it('attaches the given shared conversation as evidence (SAF-12)', async () => {
      prisma.conversationMember.findMany.mockResolvedValue([
        { userId: REPORTER },
        { userId: TARGET },
      ] as never);
      await service.report(REPORTER, { ...input, context: ReportContext.CHAT, conversationId: 'c1' });
      expect(evidence.snapshot).toHaveBeenCalledWith(TARGET, 'c1');
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ conversationId: 'c1' }),
      });
    });

    it("uses the pair's conversation for a chat-like context without an id (SAF-13)", async () => {
      prisma.match.findUnique.mockResolvedValue(buildMatch({ id: 'm1' }));
      prisma.conversation.findUnique.mockResolvedValue({ id: 'c9' } as never);
      await service.report(REPORTER, { ...input, context: ReportContext.PAST_CONTACT });
      expect(prisma.match.findUnique).toHaveBeenCalledWith({
        where: { userLowId_userHighId: { userLowId: REPORTER, userHighId: TARGET } },
        select: { id: true },
      });
      expect(evidence.snapshot).toHaveBeenCalledWith(TARGET, 'c9');
    });

    it('a profile report without an id has no conversation', async () => {
      await service.report(REPORTER, input);
      expect(prisma.match.findUnique).not.toHaveBeenCalled();
      expect(evidence.snapshot).toHaveBeenCalledWith(TARGET, null);
    });

    it('a repeat report within 30 days adds its reason to the open report (SAF-11)', async () => {
      const open = buildReport({ reasons: [ReportReason.SPAM_SCAM], details: 'first', conversationId: 'c1' });
      prisma.report.findFirst.mockResolvedValue(open);
      await service.report(REPORTER, { ...input, reason: ReportReason.HARASSMENT });
      expect(prisma.report.create).not.toHaveBeenCalled();
      expect(prisma.report.update).toHaveBeenCalledWith({
        where: { id: open.id },
        data: {
          reasons: [ReportReason.SPAM_SCAM, ReportReason.HARASSMENT],
          details: 'first',
          conversationId: 'c1',
          priority: ModerationPriority.URGENT,
        },
      });
    });

    it('a repeated reason is not duplicated and an urgent report stays urgent', async () => {
      prisma.report.findFirst.mockResolvedValue(
        buildReport({ reasons: [ReportReason.SPAM_SCAM], priority: ModerationPriority.URGENT }),
      );
      await service.report(REPORTER, input);
      expect(prisma.report.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reasons: [ReportReason.SPAM_SCAM],
            priority: ModerationPriority.URGENT,
          }),
        }),
      );
    });

    it('looks for an open report only inside the 30-day merge window (SAF-11)', async () => {
      const { now } = useFixedClock();
      await service.report(REPORTER, input);
      const since = new Date(now().getTime() - 30 * 86400_000);
      expect(prisma.report.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            reporterId: REPORTER,
            reportedId: TARGET,
            createdAt: { gte: since },
          }),
        }),
      );
    });

    it('harassment and underage reports are urgent (moderation.md Queues)', async () => {
      await service.report(REPORTER, { ...input, reason: ReportReason.HARASSMENT });
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ priority: ModerationPriority.URGENT }),
      });
    });

    it('an underage report hides the target at once with an urgent flag (SAF-16, SAF-20, SAF-23)', async () => {
      await service.report(REPORTER, { ...input, reason: ReportReason.UNDERAGE });
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: TARGET, status: MemberStatus.ACTIVE },
        data: { status: MemberStatus.HIDDEN },
      });
      expect(prisma.report.updateMany).toHaveBeenCalledWith({
        where: { reportedId: TARGET, status: { in: ['OPEN', 'IN_REVIEW'] } },
        data: { priority: ModerationPriority.URGENT },
      });
      expect(flags.raise).toHaveBeenCalledWith(TARGET, UserFlagType.AUTO_HIDDEN, ModerationPriority.URGENT, {
        reason: 'underage',
      });
      expect(events.named(SAFETY_EVENTS.autoHidden)[0]!.payload).toEqual({
        userId: TARGET,
        reason: 'underage',
      });
    });

    it('three distinct trusted reporters in 30 days auto-hide the target (SAF-18, SAF-19)', async () => {
      prisma.report.findMany.mockResolvedValue([
        { reporterId: 'r1' },
        { reporterId: 'r2' },
        { reporterId: REPORTER },
      ] as never);
      await service.report(REPORTER, input);
      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            reportedId: TARGET,
            isLowTrust: false,
            OR: [{ resolution: null }, { resolution: { not: ReportResolution.NOT_A_VIOLATION } }],
          }),
          distinct: ['reporterId'],
        }),
      );
      expect(flags.raise).toHaveBeenCalledWith(TARGET, UserFlagType.AUTO_HIDDEN, ModerationPriority.URGENT, {
        reason: 'reports',
      });
    });

    it('two distinct reporters do not auto-hide (SAF-18)', async () => {
      prisma.report.findMany.mockResolvedValue([{ reporterId: 'r1' }, { reporterId: REPORTER }] as never);
      await service.report(REPORTER, input);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(flags.raise).not.toHaveBeenCalled();
    });

    it('an already auto-hidden member gets no second flag or event (SAF-23)', async () => {
      prisma.userFlag.findFirst.mockResolvedValue({ id: 'f1' } as never);
      await service.report(REPORTER, { ...input, reason: ReportReason.UNDERAGE });
      expect(prisma.user.updateMany).toHaveBeenCalled();
      expect(flags.raise).not.toHaveBeenCalled();
      expect(events.named(SAFETY_EVENTS.autoHidden)).toHaveLength(0);
    });

    it('a banned reporter files a low-trust report that never auto-hides (SAF-17)', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.BANNED }));
      await service.report(REPORTER, { ...input, reason: ReportReason.UNDERAGE });
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ isLowTrust: true }),
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(flags.raise).not.toHaveBeenCalled();
    });

    it('5 reports dismissed as not_a_violation in 30 days make the reporter low trust (SAF-17)', async () => {
      prisma.report.count.mockResolvedValue(5);
      await service.report(REPORTER, input);
      expect(prisma.report.count).toHaveBeenCalledWith({
        where: {
          reporterId: REPORTER,
          resolution: ReportResolution.NOT_A_VIOLATION,
          resolvedAt: { gte: expect.any(Date) },
        },
      });
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ isLowTrust: true }),
      });
    });

    it('4 dismissed reports keep the reporter trusted (SAF-17)', async () => {
      prisma.report.count.mockResolvedValue(4);
      await service.report(REPORTER, input);
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ isLowTrust: false }),
      });
    });
  });

  describe('liftAutoHide', () => {
    it('resolves the AUTO_HIDDEN flag and sets a hidden member back to active (SAF-22)', async () => {
      flags.resolve.mockResolvedValue(true);
      await expect(service.liftAutoHide(TARGET, UserFlagResolution.DISMISS)).resolves.toBe(true);
      expect(flags.resolve).toHaveBeenCalledWith(
        TARGET,
        UserFlagType.AUTO_HIDDEN,
        UserFlagResolution.DISMISS,
      );
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: TARGET, status: MemberStatus.HIDDEN },
        data: { status: MemberStatus.ACTIVE },
      });
    });
  });

  describe('reportableContacts', () => {
    it('lists past matches of the last 180 days that are still visible, newest end first (SAF-13)', async () => {
      const { now } = useFixedClock();
      const ended = new Date(now().getTime() - 86400_000);
      const visible = buildMatch({ id: 'm1', userLowId: REPORTER, userHighId: TARGET, unmatchedAt: ended });
      const hidden = buildMatch({
        id: 'm2',
        userLowId: '00000000-0000-4000-8000-000000000000',
        userHighId: REPORTER,
        unmatchedAt: ended,
      });
      prisma.match.findMany.mockResolvedValue([visible, hidden]);
      const photo = { id: 'p1' };
      profiles.publicProfiles.mockResolvedValue(
        new Map([[TARGET, { userId: TARGET, firstName: 'Lan', photos: [photo] }]]),
      );

      const contacts = await service.reportableContacts(REPORTER);

      expect(prisma.match.findMany).toHaveBeenCalledWith({
        where: {
          unmatchedAt: { gte: new Date(now().getTime() - 180 * 86400_000) },
          OR: [{ userLowId: REPORTER }, { userHighId: REPORTER }],
        },
        orderBy: { unmatchedAt: 'desc' },
        take: 100,
      });
      expect(profiles.publicProfiles).toHaveBeenCalledWith(REPORTER, [
        TARGET,
        '00000000-0000-4000-8000-000000000000',
      ]);
      expect(contacts).toEqual([
        {
          userId: TARGET,
          matchId: 'm1',
          firstName: 'Lan',
          photo,
          matchedAt: visible.createdAt,
          endedAt: ended,
        },
      ]);
    });
  });

  describe('onPurged', () => {
    it('deletes every block the member is part of (P2.7, ACC-61)', async () => {
      await service.onPurged({ userId: TARGET } as never);
      expect(prisma.block.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ blockerId: TARGET }, { blockedId: TARGET }] },
      });
    });

    it('swallows a failure', async () => {
      prisma.block.deleteMany.mockRejectedValue(new Error('db down'));
      await expect(service.onPurged({ userId: TARGET } as never)).resolves.toBeUndefined();
    });
  });
});
