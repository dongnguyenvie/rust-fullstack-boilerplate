import { Injectable } from '@nestjs/common';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { ADMIN_MAX_PAGE_SIZE } from './admin.constants';
import type { AuditLogFilterInput } from './dtos/admin-audit.dto';

const encodeCursor = (id: string) => Buffer.from(id).toString('base64url');
const decodeCursor = (cursor: string) => Buffer.from(cursor, 'base64url').toString('utf8');

/** Read side of the append-only audit log (MOD-26: nothing here updates or deletes). */
@Injectable()
export class AdminAuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async query(filter: AuditLogFilterInput) {
    const first = Math.min(filter.first ?? 50, ADMIN_MAX_PAGE_SIZE);
    const where: Prisma.AdminAuditEventWhereInput = {
      ...(filter.actorId && { actorId: filter.actorId }),
      ...(filter.targetUserId && { targetUserId: filter.targetUserId }),
      ...(filter.action && { action: filter.action }),
      ...((filter.from || filter.to) && { createdAt: { ...(filter.from && { gte: filter.from }), ...(filter.to && { lte: filter.to }) } }),
      ...(filter.after && { id: { lt: decodeCursor(filter.after) } }),
    };

    // UUID v7: `id desc` is newest first and doubles as the keyset.
    const rows = await this.prisma.adminAuditEvent.findMany({
      where,
      orderBy: { id: 'desc' },
      take: first + 1,
      include: { actor: { select: { email: true } } },
    });
    const page = rows.slice(0, first);

    return {
      data: page.map((e) => ({
        id: e.id,
        actorId: e.actorId,
        actorEmail: e.actor?.email ?? null,
        action: e.action,
        entityType: e.entityType,
        entityId: e.entityId,
        targetUserId: e.targetUserId,
        before: e.beforeState,
        after: e.afterState,
        requestId: e.requestId,
        createdAt: e.createdAt,
      })),
      pageInfo: {
        hasNextPage: rows.length > first,
        hasPreviousPage: Boolean(filter.after),
        startCursor: page.length ? encodeCursor(page[0]!.id) : null,
        endCursor: page.length ? encodeCursor(page[page.length - 1]!.id) : null,
      },
    };
  }
}
