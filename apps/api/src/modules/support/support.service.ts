import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAuditService } from '../admin/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '../admin/admin-audit-vocabulary';
import { SupportRequestStatus, SUPPORT_ERRORS } from './support.constants';
import type { CloseSupportRequestInput, SubmitSupportRequestInput, SupportRequestsFilterInput } from './dtos/support.dto';

type SupportRow = Awaited<ReturnType<PrismaService['supportRequest']['findFirstOrThrow']>>;

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
  ) {}

  /** Anonymous submissions (website form) must carry an email; a member's account email is reachable through their id. */
  async submit(userId: string | null, input: SubmitSupportRequestInput) {
    const email = input.email?.trim().toLowerCase() || null;
    if (!userId && !email) {
      throw new BadRequestException({ code: SUPPORT_ERRORS.emailRequired, message: SUPPORT_ERRORS.emailRequired });
    }
    const row = await this.prisma.supportRequest.create({
      data: {
        userId,
        email,
        category: input.category,
        message: input.message.trim(),
        appVersion: input.appVersion ?? null,
        platform: input.platform ?? null,
        locale: input.locale ?? null,
      },
    });
    return toOutput(row);
  }

  /** Newest first; the cursor is the id of the last row (UUID v7 is time-ordered). */
  async list(filter: SupportRequestsFilterInput) {
    const first = filter.first ?? 20;
    const where: Prisma.SupportRequestWhereInput = filter.status ? { status: filter.status } : {};
    const after = filter.after ? decodeCursor(filter.after) : null;

    const [totalCount, rows] = await Promise.all([
      this.prisma.supportRequest.count({ where }),
      this.prisma.supportRequest.findMany({
        where: { ...where, ...(after ? { id: { lt: after } } : {}) },
        orderBy: { id: 'desc' },
        take: first + 1,
      }),
    ]);
    const hasNextPage = rows.length > first;
    const page = rows.slice(0, first);
    const last = page.at(-1);
    return {
      nodes: page.map(toOutput),
      endCursor: last ? encodeCursor(last.id) : null,
      hasNextPage,
      totalCount,
    };
  }

  async close(actorId: string, input: CloseSupportRequestInput, meta: { ip?: string | null; userAgent?: string | null } = {}) {
    const existing = await this.prisma.supportRequest.findUnique({ where: { id: input.id } });
    if (!existing) throw new NotFoundException({ code: SUPPORT_ERRORS.notFound, message: SUPPORT_ERRORS.notFound });

    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.supportRequest.update({
        where: { id: input.id },
        data: { status: SupportRequestStatus.CLOSED, adminNote: input.note ?? existing.adminNote, closedBy: actorId, closedAt: new Date() },
      });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.SUPPORT_REQUEST_CLOSE,
          entityType: AdminAuditEntity.SUPPORT_REQUEST,
          entityId: input.id,
          before: { status: existing.status },
          after: { status: updated.status },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return updated;
    });
    return toOutput(row);
  }
}

function encodeCursor(id: string): string {
  return Buffer.from(id).toString('base64url');
}

function decodeCursor(cursor: string): string {
  const id = Buffer.from(cursor, 'base64url').toString();
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    throw new BadRequestException({ code: SUPPORT_ERRORS.invalidCursor, message: SUPPORT_ERRORS.invalidCursor });
  }
  return id;
}

function toOutput(row: SupportRow) {
  return {
    id: row.id,
    userId: row.userId,
    email: row.email,
    category: row.category as never,
    message: row.message,
    appVersion: row.appVersion,
    platform: row.platform,
    locale: row.locale,
    status: row.status as SupportRequestStatus,
    adminNote: row.adminNote,
    closedAt: row.closedAt,
    createdAt: row.createdAt,
  };
}
