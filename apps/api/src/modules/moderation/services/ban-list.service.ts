import { Injectable } from '@nestjs/common';
import { ModerationErrorCode } from '@repo/core';
import type { BanEntry } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { ClientMeta } from '@core/auth/session.service';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import type { AdminAddBanEntryInput } from '../dtos/admin-add-ban-entry.input';
import type { AdminBanEntriesOutput } from '../dtos/admin-ban-entries.output';
import type { AdminRemoveBanEntryInput } from '../dtos/admin-remove-ban-entry.input';
import { BanEntryModel } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { BanEntryKind, MODERATION_RULES } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import { ModerationBanListChecker } from './ban-list.checker';

/**
 * The ban-list screens (MOD-21..23): the staff list of hash prefixes, adding a
 * value by hand and removing an entry, each audited. The entries a ban writes
 * and a restore removes are `ModerationActionsService` (MOD-20, MOD-22).
 */
@Injectable()
export class BanListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly banList: ModerationBanListChecker,
  ) {}

  // ---- ban list ----------------------------------------------------------

  async banEntries(first = 20, after?: string | null): Promise<AdminBanEntriesOutput> {
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const rows = await this.prisma.banEntry.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const hasNextPage = rows.length > take;
    const actorIds = [...new Set(page.map((r) => r.actorId).filter((id): id is string => !!id))];
    const staff = actorIds.length
      ? await this.prisma.adminAccount.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, email: true },
        })
      : [];
    const emailOf = new Map(staff.map((s) => [s.id, s.email]));
    return {
      data: page.map((row) => toBanEntryOutput(row, row.actorId ? (emailOf.get(row.actorId) ?? null) : null)),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: skip > 0,
        startCursor: page.length ? encodeOffset(skip) : null,
        endCursor: hasNextPage ? encodeOffset(skip + take) : null,
      },
    };
  }

  /** MOD-23: hashed on the way in; an already-listed value returns its existing row. */
  async addBanEntry(actorId: string, input: AdminAddBanEntryInput, meta: ClientMeta): Promise<BanEntryModel> {
    const valueHash = this.banList.hashRaw(input.kind, input.value);
    const row = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.banEntry.findUnique({ where: { valueHash } });
      if (existing) return existing;
      const created = await tx.banEntry.create({
        data: { kind: input.kind, valueHash, reason: input.reason.trim(), note: input.note.trim(), actorId },
      });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.BAN_LIST_ADD,
          entityType: AdminAuditEntity.BAN_ENTRY,
          entityId: created.id,
          after: {
            kind: created.kind,
            hashPrefix: prefix(valueHash),
            reason: created.reason,
            note: created.note,
          },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return created;
    });
    const actor = row.actorId
      ? await this.prisma.adminAccount.findUnique({ where: { id: row.actorId }, select: { email: true } })
      : null;
    return toBanEntryOutput(row, actor?.email ?? null);
  }

  /** MOD-22: manual removal with a note, audited. */
  async removeBanEntry(actorId: string, input: AdminRemoveBanEntryInput, meta: ClientMeta): Promise<boolean> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.banEntry.findUnique({ where: { id: input.id } });
      if (!row) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
      await tx.banEntry.delete({ where: { id: row.id } });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.BAN_LIST_REMOVE,
          entityType: AdminAuditEntity.BAN_ENTRY,
          entityId: row.id,
          before: {
            kind: row.kind,
            hashPrefix: prefix(row.valueHash),
            reason: row.reason,
            userId: row.userId,
            actionId: row.actionId,
          },
          after: { note: input.note.trim() },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
    return true;
  }
}

function prefix(hash: string): string {
  return hash.slice(0, 12);
}

function toBanEntryOutput(row: BanEntry, actorEmail: string | null): BanEntryModel {
  return {
    id: row.id,
    kind: row.kind as BanEntryKind,
    hashPrefix: prefix(row.valueHash),
    reason: row.reason,
    userId: row.userId,
    actorId: row.actorId,
    actorEmail,
    actionId: row.actionId,
    createdAt: row.createdAt,
  };
}
