import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import { MatchErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import { type ExpireMatchJob, MATCHES_JOBS, MATCHES_QUEUE, type MatchesJob } from '../jobs/matches.jobs';
import { MatchModel } from '../dtos/match.dto';
import { MATCH_EXPIRY, MatchEndedReason } from '../matches.constants';
import { MATCH_EVENTS, type MatchCreatedEvent, type MatchExtendedEvent } from '../matches.events';
import { MatchError } from '../matches.errors';
import { MatchesService } from '../matches.service';
import { MatchReaderService } from './match-reader.service';
import { canExtend } from '../utils/matches.util';

/**
 * Expiring matches (MAT-60..65): the delayed `matches.expire` job per expiry
 * time, the hourly backstop sweep, the first message clearing `expires_at`,
 * and the one extend per match. Ending goes through the unmatch path.
 */
@Injectable()
export class MatchExpiryService {
  private readonly logger = new Logger(MatchExpiryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly matches: MatchesService,
    private readonly reader: MatchReaderService,
    @InjectQueue(MATCHES_QUEUE) private readonly queue: Queue<MatchesJob>,
  ) {}

  @OnEvent(MATCH_EVENTS.created)
  async onMatchCreated({ matchId, expiresAt }: MatchCreatedEvent): Promise<void> {
    if (expiresAt) await this.schedule(matchId, expiresAt);
  }

  /** MAT-61: the first visible message keeps the match for good. Chats calls it on `chats.messageSent` (ENG-473). */
  async onMessageSent({ matchId }: { matchId: string }): Promise<void> {
    try {
      await this.prisma.match.updateMany({
        where: { id: matchId, expiresAt: { not: null } },
        data: { expiresAt: null },
      });
    } catch (error) {
      this.logger.error(`Clearing the expiry of ${matchId} failed: ${(error as Error).message}`);
    }
  }

  /** MAT-64: +24 h, once per match, either member, before it is due. */
  async extend(viewerId: string, matchId: string): Promise<MatchModel> {
    const match = await this.reader.activeMatch(viewerId, matchId);
    const now = new Date();
    if (!canExtend(match, now)) throw new MatchError(MatchErrorCode.EXTEND_NOT_ALLOWED);
    const expiresAt = new Date(match.expiresAt!.getTime() + MATCH_EXPIRY.extendMs);
    const { count } = await this.prisma.match.updateMany({
      where: { id: match.id, unmatchedAt: null, extendedAt: null, expiresAt: { gt: now } },
      data: { expiresAt, extendedAt: now, extendedById: viewerId },
    });
    if (!count) throw new MatchError(MatchErrorCode.EXTEND_NOT_ALLOWED);

    const event: MatchExtendedEvent = {
      matchId: match.id,
      userLowId: match.userLowId,
      userHighId: match.userHighId,
      extendedBy: viewerId,
      expiresAt,
    };
    this.events.emit(MATCH_EVENTS.extended, event);
    await this.schedule(match.id, expiresAt);
    return this.reader.matchOutput(viewerId, match.id);
  }

  /**
   * MAT-62, run by the job and the sweep. Re-reads the row: an ended match, a
   * moved or cleared `expires_at`, or a conversation with a message is left alone.
   */
  async expire({ matchId, expiresAt }: ExpireMatchJob): Promise<boolean> {
    const match = await this.prisma.match.findUnique({ where: { id: matchId } });
    if (!match || match.unmatchedAt || !match.expiresAt) return false;
    if (match.expiresAt.getTime() !== expiresAt || match.expiresAt > new Date()) return false;

    const written = await this.prisma.conversation.findFirst({
      where: { matchId, lastMessageId: { not: null } },
      select: { id: true },
    });
    if (written) {
      await this.prisma.match.updateMany({ where: { id: matchId }, data: { expiresAt: null } });
      return false;
    }
    return this.matches.end(match, MatchEndedReason.EXPIRED, null, { expiresAt: { lte: new Date() } });
  }

  /** MAT-62 backstop: due matches a lost job missed. Returns how many ended. */
  async sweep(): Promise<number> {
    const due = await this.prisma.match.findMany({
      where: { unmatchedAt: null, expiresAt: { lte: new Date() } },
      select: { id: true, expiresAt: true },
      orderBy: { expiresAt: 'asc' },
      take: MATCH_EXPIRY.sweepBatch,
    });
    let ended = 0;
    for (const m of due)
      if (await this.expire({ matchId: m.id, expiresAt: m.expiresAt!.getTime() })) ended += 1;
    return ended;
  }

  private async schedule(matchId: string, expiresAt: Date): Promise<void> {
    const at = expiresAt.getTime();
    try {
      await this.queue.add(MATCHES_JOBS.expire, { matchId, expiresAt: at } satisfies ExpireMatchJob, {
        jobId: jobId(MATCHES_JOBS.expire, matchId, at),
        delay: Math.max(0, at - Date.now()),
      });
    } catch (error) {
      // The hourly sweep ends it instead.
      this.logger.error(`Scheduling the expiry of ${matchId} failed: ${(error as Error).message}`);
    }
  }
}
