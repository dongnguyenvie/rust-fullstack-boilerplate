import { Injectable } from '@nestjs/common';
import { ClearableField, ModerationActionType } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { ModerationNotice } from '../dtos/moderation.dto';

/** Actions the member is told about once on next open (MOD-33). */
const NOTICE_TYPES: string[] = [ModerationActionType.WARN, ModerationActionType.CLEAR_CONTENT];

/**
 * The member's warning and cleared-content notices (MOD-33): listed once on
 * next open, then acknowledged. The sanctions themselves are
 * `ModerationActionsService`.
 */
@Injectable()
export class ModerationNoticesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Warnings and cleared-content notices not yet acknowledged, oldest first; the app shows them one by one on open. */
  async notices(userId: string): Promise<ModerationNotice[]> {
    const rows = await this.prisma.moderationAction.findMany({
      where: { userId, type: { in: NOTICE_TYPES }, acknowledgedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, type: true, field: true, createdAt: true },
    });
    return rows.map((row) => ({
      id: row.id,
      type: row.type as ModerationActionType,
      field: (row.field as ClearableField | null) ?? null,
      createdAt: row.createdAt,
    }));
  }

  async acknowledge(userId: string, actionId: string): Promise<boolean> {
    await this.prisma.moderationAction.updateMany({
      where: { id: actionId, userId, type: { in: NOTICE_TYPES }, acknowledgedAt: null },
      data: { acknowledgedAt: new Date() },
    });
    return true;
  }
}
