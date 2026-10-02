import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FileFeatureType } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAuditService } from '../admin/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '../admin/admin-audit-vocabulary';
import { FilesService } from '../files/files.service';
import { SupportCategory, SupportRequestStatus, SUPPORT_ERRORS } from './support.constants';
import { SupportMailService } from './support-mail.service';
import type { CloseSupportRequestInput, SubmitSupportRequestInput, SupportRequestsFilterInput } from './dtos/support.dto';

type SupportRow = Awaited<ReturnType<PrismaService['supportRequest']['findFirstOrThrow']>>;

/** APP-20b: lifetime of the screenshot URL handed to the admin console. */
const ATTACHMENT_URL_TTL_S = 10 * 60;

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly mail: SupportMailService,
    private readonly files: FilesService,
  ) {}

  /** Anonymous submissions (website form) must carry an email; a member's account email is reachable through their id. */
  async submit(userId: string | null, input: SubmitSupportRequestInput) {
    const email = input.email?.trim().toLowerCase() || null;
    if (!userId && !email) {
      throw new BadRequestException({ code: SUPPORT_ERRORS.emailRequired, message: SUPPORT_ERRORS.emailRequired });
    }
    const attachmentFileId = input.attachmentFileId ?? null;
    if (attachmentFileId && !userId) throw invalidAttachment();
    const row = await this.prisma.$transaction(async (tx) => {
      if (attachmentFileId) {
        // APP-20b: a confirmed screenshot upload of this member, claimed once.
        const file = await tx.file.findUnique({ where: { id: attachmentFileId }, select: { featureType: true } });
        if (file?.featureType !== FileFeatureType.SUPPORT_SCREENSHOT) throw invalidAttachment();
        if (!(await this.files.attach(attachmentFileId, userId!, tx))) throw invalidAttachment();
      }
      return tx.supportRequest.create({
        data: {
          userId,
          email,
          category: input.category,
          message: input.message.trim(),
          appVersion: input.appVersion ?? null,
          platform: input.platform ?? null,
          locale: input.locale ?? null,
          attachmentFileId,
        },
      });
    });
    await this.mail.requestReceived({
      category: row.category,
      message: row.message,
      appVersion: row.appVersion,
      platform: row.platform,
      locale: row.locale,
      requesterEmail: await this.requesterEmail(row),
    });
    return toOutput(row, await this.attachmentUrl(row));
  }

  /**
   * `SAFETY` first, then oldest first, so the longest-waiting request in each group is on top.
   * The cursor is `<group>:<id>` (group 0 = SAFETY, 1 = the rest; UUID v7 ids are time-ordered).
   */
  async list(filter: SupportRequestsFilterInput) {
    const first = filter.first ?? 20;
    const base: Prisma.SupportRequestWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.category ? { category: filter.category } : {}),
    };
    const after = filter.after ? decodeCursor(filter.after) : null;

    const safety: Prisma.SupportRequestWhereInput = { category: SupportCategory.SAFETY };
    const rest: Prisma.SupportRequestWhereInput = { category: { not: SupportCategory.SAFETY } };
    const afterId = (group: number): Prisma.SupportRequestWhereInput =>
      after && after.group === group ? { id: { gt: after.id } } : {};

    const fetchGroup = (group: SupportRequestGroup, take: number) =>
      this.prisma.supportRequest.findMany({
        where: { AND: [base, group === 0 ? safety : rest, afterId(group)] },
        orderBy: { id: 'asc' },
        take,
      });

    const rows: { row: SupportRow; group: SupportRequestGroup }[] = [];
    if (!after || after.group === 0) {
      for (const row of await fetchGroup(0, first + 1)) rows.push({ row, group: 0 });
    }
    if (rows.length < first + 1) {
      for (const row of await fetchGroup(1, first + 1 - rows.length)) rows.push({ row, group: 1 });
    }

    const totalCount = await this.prisma.supportRequest.count({ where: base });
    const page = rows.slice(0, first);
    const last = page.at(-1);
    return {
      nodes: await Promise.all(page.map(async (r) => toOutput(r.row, await this.attachmentUrl(r.row)))),
      endCursor: last ? encodeCursor(last.group, last.row.id) : null,
      hasNextPage: rows.length > first,
      totalCount,
    };
  }

  async close(actorId: string, input: CloseSupportRequestInput, meta: { ip?: string | null; userAgent?: string | null } = {}) {
    const existing = await this.prisma.supportRequest.findUnique({ where: { id: input.id } });
    if (!existing) throw new NotFoundException({ code: SUPPORT_ERRORS.notFound, message: SUPPORT_ERRORS.notFound });

    const reply = input.replyToMember === true;
    const note = input.note?.trim() || null;
    if (reply && !note) {
      throw new BadRequestException({ code: SUPPORT_ERRORS.noteRequired, message: SUPPORT_ERRORS.noteRequired });
    }
    const replyTo = reply ? await this.requesterEmail(existing) : null;
    if (reply && !replyTo) {
      throw new BadRequestException({ code: SUPPORT_ERRORS.noRecipient, message: SUPPORT_ERRORS.noRecipient });
    }

    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.supportRequest.update({
        where: { id: input.id },
        data: { status: SupportRequestStatus.CLOSED, adminNote: note ?? existing.adminNote, closedBy: actorId, closedAt: new Date() },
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
    if (replyTo && note) await this.mail.reply(replyTo, note, existing.message, existing.locale);
    return toOutput(row, await this.attachmentUrl(row));
  }

  /** APP-20b: null when there is none or the account purge removed it. */
  private async attachmentUrl(row: SupportRow): Promise<string | null> {
    if (!row.attachmentFileId) return null;
    const file = await this.prisma.file.findUnique({ where: { id: row.attachmentFileId }, select: { key: true, bucket: true } });
    return file ? this.files.getReadUrl(file.key, file.bucket, false, ATTACHMENT_URL_TTL_S) : null;
  }

  /** The address to write back to: the one typed on the form, else the member's account email. */
  private async requesterEmail(row: SupportRow): Promise<string | null> {
    if (row.email) return row.email;
    if (!row.userId) return null;
    const user = await this.prisma.user.findUnique({ where: { id: row.userId }, select: { email: true } });
    return user?.email ?? null;
  }
}

type SupportRequestGroup = 0 | 1;

function encodeCursor(group: SupportRequestGroup, id: string): string {
  return Buffer.from(`${group}:${id}`).toString('base64url');
}

function decodeCursor(cursor: string): { group: SupportRequestGroup; id: string } {
  const match = /^([01]):([0-9a-f-]{36})$/i.exec(Buffer.from(cursor, 'base64url').toString());
  if (!match) {
    throw new BadRequestException({ code: SUPPORT_ERRORS.invalidCursor, message: SUPPORT_ERRORS.invalidCursor });
  }
  return { group: Number(match[1]) as SupportRequestGroup, id: match[2]! };
}

function invalidAttachment() {
  return new BadRequestException({ code: SUPPORT_ERRORS.invalidAttachment, message: SUPPORT_ERRORS.invalidAttachment });
}

function toOutput(row: SupportRow, attachmentUrl: string | null = null) {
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
    attachmentUrl,
    closedAt: row.closedAt,
    createdAt: row.createdAt,
  };
}
