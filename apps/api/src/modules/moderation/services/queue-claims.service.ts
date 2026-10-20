import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ModerationErrorCode, MINUTE_MS, PhotoReviewStatus, QueueItemType } from '@repo/core';
import type { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { OPEN_REPORT_STATUSES } from '@modules/safety/safety.constants';
import { QueueClaim } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES } from '../moderation.constants';
import { VerificationStatus } from '../verification.constants';

type Tx = Prisma.TransactionClient;

/**
 * MOD-12: a moderator claims a photo or report before working it. The claim
 * lasts 30 min from the holder's last `claim` call (the admin screen calls it
 * again while the item stays open, so an idle tab lets it lapse). Others see
 * who holds it and cannot decide the item meanwhile; the decision drops it.
 */
@Injectable()
export class QueueClaimsService {
  private readonly logger = new Logger(QueueClaimsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Takes or refreshes the claim; `CLAIMED` (with the holder) when someone else holds a live one. */
  async claim(moderatorId: string, type: QueueItemType, itemId: string): Promise<QueueClaim> {
    await this.assertOpen(type, itemId);
    const expiresAt = new Date(Date.now() + MODERATION_RULES.claimMinutes * MINUTE_MS);
    // One statement, so two moderators racing for a free item cannot both win.
    const taken = await this.prisma.$queryRaw<{ item_id: string }[]>`
      INSERT INTO moderation_claims (id, item_type, item_id, moderator_id, expires_at, created_at, updated_at)
      VALUES (gen_random_uuid(), ${type}, ${itemId}::uuid, ${moderatorId}::uuid, ${expiresAt}, now(), now())
      ON CONFLICT (item_type, item_id) DO UPDATE
        SET moderator_id = EXCLUDED.moderator_id,
            expires_at = EXCLUDED.expires_at,
            created_at = CASE WHEN moderation_claims.moderator_id = EXCLUDED.moderator_id
                              THEN moderation_claims.created_at ELSE now() END,
            updated_at = now()
        WHERE moderation_claims.moderator_id = EXCLUDED.moderator_id OR moderation_claims.expires_at <= now()
      RETURNING item_id`;
    const claim = (await this.claimsFor(type, [itemId])).get(itemId);
    if (!taken.length || !claim)
      throw new ModerationError(ModerationErrorCode.CLAIMED, { claim: claim ?? null });
    return claim;
  }

  /** Lets go of the caller's own claim; a no-op otherwise. */
  async release(moderatorId: string, type: QueueItemType, itemId: string): Promise<boolean> {
    await this.prisma.moderationClaim.deleteMany({ where: { itemType: type, itemId, moderatorId } });
    return true;
  }

  /** Refuses a decision on an item someone else holds a live claim on. */
  async assertFree(moderatorId: string, type: QueueItemType, itemIds: string[]): Promise<void> {
    if (!itemIds.length) return;
    const held = await this.prisma.moderationClaim.findFirst({
      where: {
        itemType: type,
        itemId: { in: itemIds },
        moderatorId: { not: moderatorId },
        expiresAt: { gt: new Date() },
      },
      select: { itemId: true },
    });
    if (held) {
      const claim = (await this.claimsFor(type, [held.itemId])).get(held.itemId) ?? null;
      throw new ModerationError(ModerationErrorCode.CLAIMED, { claim });
    }
  }

  /** The decision ends the claim, whoever held it. */
  async drop(type: QueueItemType, itemIds: string[], tx: Tx = this.prisma): Promise<void> {
    if (!itemIds.length) return;
    await tx.moderationClaim.deleteMany({ where: { itemType: type, itemId: { in: itemIds } } });
  }

  /** Live claims on the given items, with the holder's name, for the queue rows. */
  async claimsFor(type: QueueItemType, itemIds: string[]): Promise<Map<string, QueueClaim>> {
    const result = new Map<string, QueueClaim>();
    if (!itemIds.length) return result;
    const rows = await this.prisma.moderationClaim.findMany({
      where: { itemType: type, itemId: { in: itemIds }, expiresAt: { gt: new Date() } },
    });
    if (!rows.length) return result;
    // Moderators are AdminAccounts, which carry no name: the email is what the console shows.
    const staff = await this.prisma.adminAccount.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.moderatorId))] } },
      select: { id: true, email: true },
    });
    const nameOf = new Map(staff.map((a) => [a.id, a.email]));
    for (const row of rows) {
      result.set(row.itemId, {
        itemType: type,
        itemId: row.itemId,
        moderatorId: row.moderatorId,
        moderatorName: nameOf.get(row.moderatorId) ?? '',
        claimedAt: row.createdAt,
        expiresAt: row.expiresAt,
      });
    }
    return result;
  }

  /** Expired rows are already free; this only keeps the table small. */
  async sweepExpired(): Promise<void> {
    try {
      await this.prisma.moderationClaim.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    } catch (error) {
      this.logger.error(`Claim sweep failed: ${(error as Error).message}`, (error as Error).stack);
    }
  }

  private async assertOpen(type: QueueItemType, itemId: string): Promise<void> {
    if (type === QueueItemType.PHOTO) {
      const review = await this.prisma.photoReview.findUnique({
        where: { id: itemId },
        select: { status: true },
      });
      if (!review) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
      if (review.status !== PhotoReviewStatus.NEEDS_REVIEW && review.status !== PhotoReviewStatus.SCREENING) {
        throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
      }
      return;
    }
    if (type === QueueItemType.VERIFICATION) {
      const request = await this.prisma.verificationRequest.findUnique({
        where: { id: itemId },
        select: { status: true },
      });
      if (!request) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
      if (request.status !== VerificationStatus.PENDING)
        throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
      return;
    }
    const report = await this.prisma.report.findUnique({ where: { id: itemId }, select: { status: true } });
    if (!report) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (!OPEN_REPORT_STATUSES.includes(report.status))
      throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
  }
}
