import { Injectable, Logger } from '@nestjs/common';
import {
  dateOnlyFromDate,
  EntitlementStatus,
  MemberStatus,
  PermissionKey,
  SubscriptionTier,
  SwipeAction,
  AdminErrorCode,
} from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { AdminAccessService } from './admin-access.service';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminError } from '../admin.errors';
import { decodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import { ADMIN_MAX_PAGE_SIZE, ADMIN_PHOTO_URL_TTL_S, ADMIN_USERS_PAGE_SIZE } from '../admin.constants';
import type { AdminUsersInput } from '../dtos/admin-users.input';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HISTORY_LIMIT = 200;
const REPORT_LIMIT = 100;

/** `ab***@example.com`: enough to recognise an address, not to read it. */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

function ageOf(birthday: Date | null, now = new Date()): number | null {
  if (!birthday) return null;
  let age = now.getUTCFullYear() - birthday.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birthday.getUTCMonth() ||
    (now.getUTCMonth() === birthday.getUTCMonth() && now.getUTCDate() < birthday.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

const isIdCursor = (value: { id?: string }): value is { id: string } => typeof value.id === 'string';

/** Member search and detail for the admin console (ADM-8..12). */
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AdminAccessService,
    private readonly s3: S3Service,
  ) {}

  async search(principal: StaffPrincipal, filter: AdminUsersInput) {
    const canSeePrivate = this.access.can(principal, PermissionKey.USER_READ_PRIVATE);
    const first = Math.min(filter.first ?? ADMIN_USERS_PAGE_SIZE, ADMIN_MAX_PAGE_SIZE);
    const and: Prisma.UserWhereInput[] = [{ isDemo: false }];

    const query = filter.query?.trim();
    if (query) and.push(await this.queryClause(principal, query, canSeePrivate));

    if (filter.status === MemberStatus.DELETED)
      and.push({ OR: [{ status: MemberStatus.DELETED }, { deletedAt: { not: null } }] });
    else if (filter.status) and.push({ status: filter.status, deletedAt: null });

    if (filter.tier === SubscriptionTier.FREE) {
      and.push({ id: { notIn: await this.paidUserIds() } });
    } else if (filter.tier) {
      and.push({ id: { in: await this.userIdsWithTier(filter.tier) } });
    }
    if (filter.flagged !== undefined) {
      const ids = await this.flaggedUserIds();
      and.push({ id: filter.flagged ? { in: ids } : { notIn: ids } });
    }
    if (filter.hasOpenReport !== undefined) {
      const ids = await this.openReportedUserIds();
      and.push({ id: filter.hasOpenReport ? { in: ids } : { notIn: ids } });
    }
    if (filter.after) and.push({ id: { lt: decodeCursor(filter.after, isIdCursor).id } });

    // UUID v7 ids sort by creation time, so `id desc` is "newest first" and a stable keyset.
    const rows = await this.prisma.user.findMany({
      where: { AND: and },
      orderBy: { id: 'desc' },
      take: first + 1,
      select: { id: true, email: true, firstName: true, status: true, deletedAt: true, createdAt: true },
    });
    const { data: page, pageInfo } = paginate(rows, {
      first,
      after: filter.after,
      cursorOf: (r) => ({ id: r.id }),
    });

    const ids = page.map((r) => r.id);
    const [flagged, reported] = await Promise.all([
      this.prisma.userFlag.findMany({
        where: { userId: { in: ids }, resolvedAt: null },
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.prisma.report.findMany({
        where: { reportedId: { in: ids }, status: 'OPEN' },
        distinct: ['reportedId'],
        select: { reportedId: true },
      }),
    ]);
    const flaggedSet = new Set(flagged.map((f) => f.userId));
    const reportedSet = new Set(reported.map((r) => r.reportedId));

    return {
      data: page.map((r) => {
        const deleted = r.deletedAt !== null || r.status === MemberStatus.DELETED;
        return {
          id: r.id,
          // ADM-10: a deleted account shows no content, only its moderation history.
          email: deleted ? null : canSeePrivate ? r.email : maskEmail(r.email),
          firstName: deleted ? null : r.firstName,
          status: r.status as MemberStatus,
          deleted,
          createdAt: r.createdAt,
          flagged: flaggedSet.has(r.id),
          hasOpenReport: reportedSet.has(r.id),
        };
      }),
      pageInfo,
    };
  }

  async detail(principal: StaffPrincipal, id: string) {
    const canSeePrivate = this.access.can(principal, PermissionKey.USER_READ_PRIVATE);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || user.isDemo) throw new AdminError(AdminErrorCode.NOT_FOUND);
    const deleted = user.deletedAt !== null || user.status === MemberStatus.DELETED;
    const now = new Date();

    const [
      profile,
      photos,
      discovery,
      identities,
      sessions,
      entitlement,
      reportsReceived,
      reportsMade,
      flags,
      history,
      swipes,
      likes,
      matches,
      messagesSent,
      blocksMade,
      blocksReceived,
      screenings,
      sanctions,
      banEntries,
    ] = await Promise.all([
      this.prisma.profile.findUnique({ where: { userId: id } }),
      this.prisma.photo.findMany({
        where: { userId: id },
        orderBy: [{ deletedAt: { sort: 'asc', nulls: 'first' } }, { position: 'asc' }],
      }),
      this.prisma.discoveryPreference.findUnique({ where: { userId: id } }),
      this.prisma.identity.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
      canSeePrivate
        ? this.prisma.session.findMany({
            where: { userId: id, revokedAt: null, expiresAt: { gt: now } },
            orderBy: { lastUsedAt: 'desc' },
          })
        : Promise.resolve([]),
      this.prisma.entitlement.findFirst({
        where: {
          userId: id,
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { gt: now },
        },
        orderBy: { expiresAt: 'desc' },
      }),
      this.prisma.report.findMany({ where: { reportedId: id }, orderBy: { id: 'desc' }, take: REPORT_LIMIT }),
      this.prisma.report.findMany({ where: { reporterId: id }, orderBy: { id: 'desc' }, take: REPORT_LIMIT }),
      this.prisma.userFlag.findMany({ where: { userId: id }, orderBy: { id: 'desc' } }),
      this.prisma.adminAuditEvent.findMany({
        where: { targetUserId: id },
        orderBy: { id: 'desc' },
        take: HISTORY_LIMIT,
        include: { actor: { select: { email: true } } },
      }),
      this.prisma.swipe.count({ where: { swiperId: id } }),
      this.prisma.swipe.count({
        where: { swiperId: id, action: { in: [SwipeAction.LIKE, SwipeAction.SUPER_LIKE] } },
      }),
      this.prisma.match.count({ where: { OR: [{ userLowId: id }, { userHighId: id }] } }),
      this.prisma.message.count({ where: { senderId: id } }),
      this.prisma.block.count({ where: { blockerId: id } }),
      this.prisma.block.count({ where: { blockedId: id } }),
      this.prisma.photoReview.findMany({ where: { userId: id, kind: 'PROFILE' }, orderBy: { id: 'desc' } }),
      this.prisma.moderationAction.findMany({
        where: { userId: id },
        orderBy: { id: 'desc' },
        take: HISTORY_LIMIT,
      }),
      this.prisma.banEntry.count({ where: { userId: id } }),
    ]);
    // Newest screening per photo wins (MOD-10); rows come newest first.
    const screeningOf = new Map<string, (typeof screenings)[number]>();
    for (const r of screenings) if (r.photoId && !screeningOf.has(r.photoId)) screeningOf.set(r.photoId, r);

    const urls = await this.photoUrls(photos);

    const otherIds = [
      ...new Set([...reportsReceived.map((r) => r.reporterId), ...reportsMade.map((r) => r.reportedId)]),
    ];
    const others = otherIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: otherIds } },
          select: { id: true, firstName: true },
        })
      : [];
    const otherName = new Map(others.map((u) => [u.id, u.firstName]));

    const mask = (email: string | null) => (email === null ? null : canSeePrivate ? email : maskEmail(email));
    const reportInfo = (otherOf: 'reporterId' | 'reportedId') => (r: (typeof reportsReceived)[number]) => ({
      id: r.id,
      otherUserId: r[otherOf],
      otherFirstName: otherName.get(r[otherOf]) ?? null,
      reasons: r.reasons,
      status: r.status,
      resolution: r.resolution,
      createdAt: r.createdAt,
      resolvedAt: r.resolvedAt,
    });

    return {
      id: user.id,
      account: {
        status: user.status as MemberStatus,
        suspendedUntil: user.suspendedUntil,
        createdAt: user.createdAt,
        // DIS-80: the throttled activity stamp, not the newest session.
        lastActiveAt: user.lastActiveAt,
        deletedAt: user.deletedAt,
        purgeAfter: user.purgeAfter,
        email: deleted ? null : mask(user.email),
        signInMethods: deleted
          ? []
          : identities.map((i) => ({ provider: i.provider, email: mask(i.email), createdAt: i.createdAt })),
      },
      profile: deleted
        ? {
            firstName: null,
            age: null,
            birthday: null,
            gender: null,
            locale: null,
            bio: null,
            jobTitle: null,
            interests: [],
          }
        : {
            firstName: user.firstName,
            age: ageOf(user.birthday),
            birthday: canSeePrivate && user.birthday ? dateOnlyFromDate(user.birthday) : null,
            gender: user.gender,
            locale: user.locale,
            bio: profile?.bio ?? null,
            jobTitle: profile?.jobTitle ?? null,
            interests: profile?.interests ?? [],
          },
      // Rejected and removed photos stay listed: the reviewer needs the whole picture.
      photos: deleted
        ? []
        : photos.map((p) => ({
            id: p.id,
            position: p.position,
            moderationStatus: p.moderationStatus,
            rejectionReason: p.rejectionReason,
            moderatedAt: p.moderatedAt,
            screeningLabels: screeningOf.get(p.id)?.labels ?? null,
            screeningStatus: screeningOf.get(p.id)?.status ?? null,
            url: urls.get(p.id) ?? null,
            deletedAt: p.deletedAt,
            createdAt: p.createdAt,
          })),
      discovery: discovery
        ? {
            maxDistanceKm: discovery.maxDistanceKm,
            ageMin: discovery.ageMin,
            ageMax: discovery.ageMax,
            interestedIn: user.interestedIn,
            paused: user.status === MemberStatus.PAUSED,
          }
        : null,
      subscription: {
        tier: (entitlement?.plan as SubscriptionTier | undefined) ?? SubscriptionTier.FREE,
        expiresAt: entitlement?.expiresAt ?? null,
        status: entitlement?.status ?? null,
      },
      counts: {
        swipes,
        likes,
        matches,
        messagesSent,
        reportsReceived: reportsReceived.length,
        reportsMade: reportsMade.length,
        blocksMade,
        blocksReceived,
      },
      reportsReceived: reportsReceived.map(reportInfo('reporterId')),
      reportsMade: reportsMade.map(reportInfo('reportedId')),
      flags: flags.map((f) => ({
        id: f.id,
        type: f.type,
        priority: f.priority,
        resolution: f.resolution,
        createdAt: f.createdAt,
        resolvedAt: f.resolvedAt,
      })),
      sanctions: sanctions.map((a) => ({
        id: a.id,
        type: a.type,
        reason: a.reason,
        note: a.note,
        expiresAt: a.expiresAt,
        actorId: a.actorId,
        reportId: a.reportId,
        createdAt: a.createdAt,
      })),
      onBanList: banEntries > 0,
      moderationHistory: history.map((e) => ({
        id: e.id,
        action: e.action,
        entityType: e.entityType,
        entityId: e.entityId,
        actorId: e.actorId,
        actorEmail: e.actor?.email ?? null,
        before: e.beforeState,
        after: e.afterState,
        createdAt: e.createdAt,
      })),
      sessions: sessions.map((s) => ({
        id: s.id,
        deviceName: s.deviceName,
        platform: s.platform,
        appVersion: s.appVersion,
        ip: s.ip,
        lastUsedAt: s.lastUsedAt,
        createdAt: s.createdAt,
      })),
    };
  }

  /**
   * ADM-8: exact member id / report id, first-name prefix; email and Google/Apple subject need
   * `user:read_private` (FORBIDDEN and an audit entry without it).
   */
  private async queryClause(
    principal: StaffPrincipal,
    query: string,
    canSeePrivate: boolean,
  ): Promise<Prisma.UserWhereInput> {
    if (query.includes('@')) {
      if (!canSeePrivate)
        await this.access.require(principal, PermissionKey.USER_READ_PRIVATE, 'adminUsers.searchByEmail');
      return { email: query.toLowerCase() };
    }
    if (UUID.test(query)) {
      const id = query.toLowerCase();
      const report = await this.prisma.report.findUnique({ where: { id }, select: { reportedId: true } });
      return { id: { in: report ? [id, report.reportedId] : [id] } };
    }
    const or: Prisma.UserWhereInput[] = [{ firstName: { startsWith: query, mode: 'insensitive' } }];
    if (canSeePrivate) {
      const subject = await this.prisma.identity.findMany({
        where: { providerUserId: query },
        select: { userId: true },
      });
      if (subject.length) or.push({ id: { in: subject.map((s) => s.userId) } });
    }
    return { OR: or };
  }

  private async userIdsWithTier(tier: SubscriptionTier): Promise<string[]> {
    const rows = await this.prisma.entitlement.findMany({
      where: {
        plan: tier,
        status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
        expiresAt: { gt: new Date() },
      },
      distinct: ['userId'],
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  private async paidUserIds(): Promise<string[]> {
    const rows = await this.prisma.entitlement.findMany({
      where: {
        status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
        expiresAt: { gt: new Date() },
      },
      distinct: ['userId'],
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  private async flaggedUserIds(): Promise<string[]> {
    const rows = await this.prisma.userFlag.findMany({
      where: { resolvedAt: null },
      distinct: ['userId'],
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  private async openReportedUserIds(): Promise<string[]> {
    const rows = await this.prisma.report.findMany({
      where: { status: 'OPEN' },
      distinct: ['reportedId'],
      select: { reportedId: true },
    });
    return rows.map((r) => r.reportedId);
  }

  /** ADM-19: short-lived signed URLs for the photos still on file; a signing failure leaves that one without. */
  private async photoUrls(
    photos: { id: string; storageKey: string; bucket: string; deletedAt: Date | null }[],
  ) {
    const signed = await Promise.all(
      photos
        .filter((p) => !p.deletedAt)
        .map(async (p) => {
          try {
            const { url } = await this.s3.createPresignedDownloadUrl({
              key: p.storageKey,
              bucket: p.bucket,
              expiresIn: ADMIN_PHOTO_URL_TTL_S,
            });
            return [p.id, url] as const;
          } catch (error) {
            this.logger.warn(`Signing photo ${p.id} failed: ${(error as Error).message}`);
            return null;
          }
        }),
    );
    return new Map(signed.filter((entry) => entry !== null));
  }
}
