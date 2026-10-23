import { Injectable } from '@nestjs/common';
import { MatchErrorCode } from '@repo/core';
import type { Match } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { ProfilesService } from '@modules/profiles';
import { paginate } from '@shared/pagination/paginate';
import { MatchModel } from '../dtos/match.dto';
import type { MatchesOutput } from '../dtos/matches.output';
import { decodeMatchCursor, type MatchCursor } from '../matches.cursor';
import { MATCHES_PAGE_MAX, MATCHES_PAGE_SIZE, UNSEEN_MATCHES_MAX } from '../matches.constants';
import { MatchError } from '../matches.errors';
import { canExtend } from '../utils/matches.util';

/** MAT-12: the viewer's own seen timestamp is still empty. */
function isNewFor(viewerId: string, match: Match): boolean {
  return (match.userLowId === viewerId ? match.seenByLowAt : match.seenByHighAt) === null;
}

/**
 * A member's matches as they read them: the MAT-10 payload, one active match
 * (P3.4), the unseen replay and the seen marker (MAT-12), and the paged list
 * (MAT-20..24). The other member's card is `ProfilesService.publicProfiles`.
 */
@Injectable()
export class MatchReaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: ProfilesService,
  ) {}

  /** MAT-10 payload for `viewerId`; null when the other member is not visible to them. */
  async toOutput(viewerId: string, match: Match): Promise<MatchModel | null> {
    return (await this.toOutputs(viewerId, [match]))[0] ?? null;
  }

  private async toOutputs(viewerId: string, rows: Match[]): Promise<MatchModel[]> {
    const otherOf = (m: Match) => (m.userLowId === viewerId ? m.userHighId : m.userLowId);
    const profiles = await this.profiles.publicProfiles(viewerId, rows.map(otherOf));
    const items: MatchModel[] = [];
    for (const m of rows) {
      const other = profiles.get(otherOf(m));
      if (other) {
        items.push({
          id: m.id,
          other,
          createdAt: m.createdAt,
          isSuperLike: m.isSuperLike,
          isNew: isNewFor(viewerId, m),
          expiresAt: m.expiresAt,
          canExtend: canExtend(m),
        });
      }
    }
    return items;
  }

  /** A match the viewer is in and that is still active, or `NOT_FOUND` (P3.4). */
  async activeMatch(viewerId: string, matchId: string): Promise<Match> {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, unmatchedAt: null, OR: [{ userLowId: viewerId }, { userHighId: viewerId }] },
    });
    if (!match) throw new MatchError(MatchErrorCode.NOT_FOUND);
    return match;
  }

  async matchOutput(viewerId: string, matchId: string): Promise<MatchModel> {
    const output = await this.toOutput(viewerId, await this.activeMatch(viewerId, matchId));
    if (!output) throw new MatchError(MatchErrorCode.NOT_FOUND);
    return output;
  }

  /** MAT-12: unseen active matches, newest first; the client replays the first 3 on app open. */
  async unseen(viewerId: string, first = UNSEEN_MATCHES_MAX): Promise<MatchModel[]> {
    const size = Math.min(Math.max(Math.trunc(first) || UNSEEN_MATCHES_MAX, 1), UNSEEN_MATCHES_MAX);
    const rows = await this.prisma.match.findMany({
      where: {
        unmatchedAt: null,
        OR: [
          { userLowId: viewerId, seenByLowAt: null },
          { userHighId: viewerId, seenByHighAt: null },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: size,
    });
    return this.toOutputs(viewerId, rows);
  }

  /** MAT-12: idempotent; the first call sets the viewer's timestamp, later calls keep it. */
  async markSeen(viewerId: string, matchId: string): Promise<boolean> {
    const match = await this.activeMatch(viewerId, matchId);
    const isLow = match.userLowId === viewerId;
    await this.prisma.match.updateMany({
      where: { id: match.id, ...(isLow ? { seenByLowAt: null } : { seenByHighAt: null }) },
      data: isLow ? { seenByLowAt: new Date() } : { seenByHighAt: new Date() },
    });
    return true;
  }

  /** MAT-20..24: active matches, newest first, 30 per page. Suspended or blocked members drop out (MAT-23, MAT-24). */
  async list(viewerId: string, first = MATCHES_PAGE_SIZE, after?: string | null): Promise<MatchesOutput> {
    const size = Math.min(Math.max(Math.trunc(first) || MATCHES_PAGE_SIZE, 1), MATCHES_PAGE_MAX);
    const cursor = decodeMatchCursor(after);
    const rows = await this.prisma.match.findMany({
      where: {
        unmatchedAt: null,
        OR: [{ userLowId: viewerId }, { userHighId: viewerId }],
        ...(cursor
          ? {
              AND: [
                {
                  OR: [
                    { createdAt: { lt: cursor.createdAt } },
                    { createdAt: cursor.createdAt, id: { lt: cursor.id } },
                  ],
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: size + 1,
    });
    const { data, pageInfo } = paginate(rows, {
      first: size,
      after,
      cursorOf: (m): MatchCursor => ({ t: m.createdAt.toISOString(), id: m.id }),
    });
    return { data: await this.toOutputs(viewerId, data), pageInfo };
  }
}
