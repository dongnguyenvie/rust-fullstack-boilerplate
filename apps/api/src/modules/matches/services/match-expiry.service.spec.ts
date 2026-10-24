import { getQueueToken } from '@nestjs/bullmq';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { HOUR_MS, MatchErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId, QUEUES } from '@jobs/contracts';
import { MatchesProducer } from '@jobs/producers';
import {
  buildConversation,
  buildMatch,
  createEventsSpy,
  createPrismaMock,
  createQueueFake,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
  type QueueFake,
} from '@test/index';
import { MATCH_EXPIRY, MatchEndedReason } from '../matches.constants';
import { MATCH_EVENTS } from '../matches.events';
import { MatchError } from '../matches.errors';
import { MatchesService } from '../matches.service';
import { MatchReaderService } from './match-reader.service';
import { MatchExpiryService } from './match-expiry.service';

const inHours = (h: number) => new Date(TEST_NOW.getTime() + h * HOUR_MS);

describe('MatchExpiryService', () => {
  let service: MatchExpiryService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  let queue: QueueFake;
  const matches = { activeMatch: jest.fn(), matchOutput: jest.fn(), end: jest.fn() };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    events = createEventsSpy();
    queue = createQueueFake();
    matches.matchOutput.mockImplementation(async (_viewer: string, id: string) => ({ id }));
    matches.end.mockResolvedValue(true);
    const module = await createTestingModule(
      [MatchExpiryService, MatchesProducer],
      [
        { token: PrismaService, useValue: prisma },
        { token: EventEmitter2, useValue: events },
        { token: MatchesService, useValue: matches },
        { token: MatchReaderService, useValue: matches },
        { token: getQueueToken(QUEUES.matches.name), useValue: queue },
      ],
    );
    service = module.get(MatchExpiryService);
  });

  afterEach(useRealClock);

  describe('onMatchCreated', () => {
    it('MAT-62: schedules the matches.expire job at expires_at', async () => {
      const matchId = uuid();
      await service.onMatchCreated({ matchId, expiresAt: inHours(48) } as never);
      const at = inHours(48).getTime();
      expect(queue.jobs).toEqual([
        {
          name: QUEUES.matches.jobs.expire,
          data: { matchId, expiresAt: at },
          opts: { jobId: jobId(QUEUES.matches.jobs.expire, matchId, at), delay: 48 * HOUR_MS },
        },
      ]);
    });

    it('MAT-60: a match without expires_at schedules nothing', async () => {
      await service.onMatchCreated({ matchId: uuid(), expiresAt: null } as never);
      expect(queue.jobs).toHaveLength(0);
    });

    it('MAT-62: a queue failure is swallowed; the hourly sweep is the backstop', async () => {
      queue.add.mockRejectedValueOnce(new Error('redis down'));
      await expect(
        service.onMatchCreated({ matchId: uuid(), expiresAt: inHours(1) } as never),
      ).resolves.toBeUndefined();
    });
  });

  describe('onMessageSent', () => {
    it('MAT-61: the first visible message clears expires_at for good', async () => {
      const matchId = uuid();
      await service.onMessageSent({ matchId } as never);
      expect(prisma.match.updateMany).toHaveBeenCalledWith({
        where: { id: matchId, expiresAt: { not: null } },
        data: { expiresAt: null },
      });
    });

    it('MAT-61: a database error is logged, not thrown', async () => {
      prisma.match.updateMany.mockRejectedValue(new Error('db'));
      await expect(service.onMessageSent({ matchId: uuid() } as never)).resolves.toBeUndefined();
    });
  });

  describe('extend', () => {
    it('MAT-64, MAT-66: adds 24 h once, records who extended, emits matches.extended and schedules the new expiry', async () => {
      const viewer = uuid();
      const match = buildMatch({ userLowId: viewer, expiresAt: inHours(10) });
      matches.activeMatch.mockResolvedValue(match);
      prisma.match.updateMany.mockResolvedValue({ count: 1 });

      expect(await service.extend(viewer, match.id)).toEqual({ id: match.id });
      const expiresAt = inHours(10 + 24);
      expect(prisma.match.updateMany).toHaveBeenCalledWith({
        where: { id: match.id, unmatchedAt: null, extendedAt: null, expiresAt: { gt: TEST_NOW } },
        data: { expiresAt, extendedAt: TEST_NOW, extendedById: viewer },
      });
      expect(events.named(MATCH_EVENTS.extended).map((e) => e.payload)).toEqual([
        {
          matchId: match.id,
          userLowId: match.userLowId,
          userHighId: match.userHighId,
          extendedBy: viewer,
          expiresAt,
        },
      ]);
      expect(queue.jobs[0]).toMatchObject({
        data: { matchId: match.id, expiresAt: expiresAt.getTime() },
        opts: { delay: 34 * HOUR_MS },
      });
      expect(MATCH_EXPIRY.extendMs).toBe(24 * HOUR_MS);
    });

    it('MAT-64: an ended or foreign match is NOT_FOUND', async () => {
      matches.activeMatch.mockRejectedValue(new MatchError(MatchErrorCode.NOT_FOUND));
      await expect(service.extend(uuid(), uuid())).rejects.toMatchObject({ code: MatchErrorCode.NOT_FOUND });
      expect(prisma.match.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      ['has no expires_at (messages, or created before MAT-60)', { expiresAt: null }],
      ['was already extended', { expiresAt: inHours(5), extendedAt: TEST_NOW }],
      ['is past expires_at', { expiresAt: inHours(-1) }],
    ])('MAT-64: EXTEND_NOT_ALLOWED when the match %s', async (_label, fields) => {
      matches.activeMatch.mockResolvedValue(buildMatch(fields));
      await expect(service.extend(uuid(), uuid())).rejects.toMatchObject({
        code: MatchErrorCode.EXTEND_NOT_ALLOWED,
      });
      expect(prisma.match.updateMany).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('MAT-64: a concurrent extend that wins first leaves the second with EXTEND_NOT_ALLOWED', async () => {
      matches.activeMatch.mockResolvedValue(buildMatch({ expiresAt: inHours(5) }));
      prisma.match.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.extend(uuid(), uuid())).rejects.toMatchObject({
        code: MatchErrorCode.EXTEND_NOT_ALLOWED,
      });
      expect(events.emitted).toHaveLength(0);
      expect(queue.jobs).toHaveLength(0);
    });
  });

  describe('expire', () => {
    const due = (o = {}) => buildMatch({ expiresAt: inHours(0), ...o });

    it('MAT-62: ends a due match with no message through the unmatch path, reason expired, nobody as actor', async () => {
      const match = due();
      prisma.match.findUnique.mockResolvedValue(match);
      prisma.conversation.findFirst.mockResolvedValue(null);
      expect(await service.expire({ matchId: match.id, expiresAt: match.expiresAt!.getTime() })).toBe(true);
      expect(matches.end).toHaveBeenCalledWith(match, MatchEndedReason.EXPIRED, null, {
        expiresAt: { lte: TEST_NOW },
      });
    });

    it.each([
      ['the match is gone', null],
      ['the match already ended', due({ unmatchedAt: TEST_NOW })],
      ['expires_at was cleared', due({ expiresAt: null })],
    ])('MAT-62: does nothing when %s', async (_label, row) => {
      prisma.match.findUnique.mockResolvedValue(row as never);
      expect(await service.expire({ matchId: uuid(), expiresAt: TEST_NOW.getTime() })).toBe(false);
      expect(matches.end).not.toHaveBeenCalled();
    });

    it('MAT-62: does nothing when an extend moved expires_at later (its own job will run)', async () => {
      const match = due({ expiresAt: inHours(24) });
      prisma.match.findUnique.mockResolvedValue(match);
      expect(await service.expire({ matchId: match.id, expiresAt: TEST_NOW.getTime() })).toBe(false);
      expect(matches.end).not.toHaveBeenCalled();
    });

    it('MAT-62: a job that runs before expires_at does nothing', async () => {
      const match = due({ expiresAt: inHours(1) });
      prisma.match.findUnique.mockResolvedValue(match);
      expect(await service.expire({ matchId: match.id, expiresAt: match.expiresAt!.getTime() })).toBe(false);
    });

    it('MAT-61, MAT-62: a conversation with a message clears expires_at instead of ending', async () => {
      const match = due();
      prisma.match.findUnique.mockResolvedValue(match);
      prisma.conversation.findFirst.mockResolvedValue(
        buildConversation({ matchId: match.id, lastMessageId: uuid() }),
      );
      expect(await service.expire({ matchId: match.id, expiresAt: match.expiresAt!.getTime() })).toBe(false);
      expect(prisma.match.updateMany).toHaveBeenCalledWith({
        where: { id: match.id },
        data: { expiresAt: null },
      });
      expect(matches.end).not.toHaveBeenCalled();
    });
  });

  describe('sweep', () => {
    it('MAT-62: the backstop ends due matches a lost job missed and counts them', async () => {
      const [a, b] = [buildMatch({ expiresAt: inHours(-2) }), buildMatch({ expiresAt: inHours(-1) })];
      prisma.match.findMany.mockResolvedValue([a, b]);
      prisma.match.findUnique.mockImplementation((async ({ where }: { where: { id: string } }) =>
        where.id === a.id ? a : b) as never);
      prisma.conversation.findFirst.mockResolvedValue(null);
      matches.end.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      expect(await service.sweep()).toBe(1);
      expect(prisma.match.findMany).toHaveBeenCalledWith({
        where: { unmatchedAt: null, expiresAt: { lte: TEST_NOW } },
        select: { id: true, expiresAt: true },
        orderBy: { expiresAt: 'asc' },
        take: MATCH_EXPIRY.sweepBatch,
      });
    });
  });
});
