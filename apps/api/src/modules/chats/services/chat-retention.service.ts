import { Injectable } from '@nestjs/common';
import { DAY_MS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { FilesService } from '@modules/files';
import { CHAT_LIMITS } from '../chats.constants';

/**
 * Retention run by the `housekeeping.chats-retention` job (ENG-486): closed conversations are deleted
 * after 180 days (CHA-27) and unsent content is scrubbed (CHA-93).
 */
@Injectable()
export class ChatRetentionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
  ) {}

  /**
   * CHA-93: unsent content older than 180 days is cleared and its file
   * released; evidence snapshots taken before keep their own copy.
   */
  async scrubUnsent(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - CHAT_LIMITS.unsentRetentionDays * DAY_MS);
    const rows = await this.prisma.message.findMany({
      where: { unsentAt: { lt: cutoff }, scrubbedAt: null },
      select: { id: true, photoFileId: true, voiceFileId: true },
      take: 500,
    });
    if (!rows.length) return 0;
    await this.prisma.$transaction(async (tx) => {
      for (const row of rows) {
        if (row.photoFileId) await this.files.release(row.photoFileId, tx);
        if (row.voiceFileId) await this.files.release(row.voiceFileId, tx);
      }
      await tx.message.updateMany({
        where: { id: { in: rows.map((r) => r.id) } },
        data: {
          scrubbedAt: now,
          text: null,
          photoFileId: null,
          photoKey: null,
          photoBucket: null,
          gifProvider: null,
          gifId: null,
          gifUrl: null,
          gifStillUrl: null,
          gifWidth: null,
          gifHeight: null,
          voiceFileId: null,
          voiceKey: null,
          voiceBucket: null,
          voiceWaveform: [],
        },
      });
    });
    return rows.length;
  }

  /** CHA-27: hard-deletes conversations closed more than 180 days ago, and their photo files. */
  async purgeClosed(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - CHAT_LIMITS.retentionDays * DAY_MS);
    const closed = await this.prisma.conversation.findMany({
      where: { closedAt: { lt: cutoff } },
      select: { id: true },
      take: 500,
    });
    if (!closed.length) return 0;
    const ids = closed.map((c) => c.id);
    await this.prisma.$transaction(async (tx) => {
      const files = await tx.message.findMany({
        where: {
          conversationId: { in: ids },
          OR: [{ photoFileId: { not: null } }, { voiceFileId: { not: null } }],
        },
        select: { photoFileId: true, voiceFileId: true },
      });
      for (const { photoFileId, voiceFileId } of files) {
        if (photoFileId) await this.files.release(photoFileId, tx);
        if (voiceFileId) await this.files.release(voiceFileId, tx);
      }
      await tx.conversation.deleteMany({ where: { id: { in: ids } } });
    });
    return ids.length;
  }
}
