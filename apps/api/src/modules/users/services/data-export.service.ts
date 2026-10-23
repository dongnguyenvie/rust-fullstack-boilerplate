import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ZipArchive } from 'archiver';
import { Queue } from 'bullmq';
import { dateOnlyFromDate, DAY_MS, HOUR_MS, Locale, UserErrorCode, DataExportStatus } from '@repo/core';
import { EMAIL_SERVICE, IEmailService } from '@core/email/email.service.interface';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { jobId } from '@queue/core';
import { type BuildDataExportJob, USERS_JOBS, USERS_QUEUE, type UsersJob } from '../jobs/users.jobs';
import { UserError } from '../users.errors';
import { DATA_EXPORT } from '../users.constants';

const README = `Heart Flint: a copy of your personal data

account.json                 your account and linked sign-in methods
profile.json                 your profile and discovery settings
photos/                      your photos (originals) and photos.json
matches.json                 your matches (the other member's first name only)
messages.json                the messages you sent
swipes.json                  your swipes (the other member's first name only)
blocks_reports_made.json     blocks you made and reports you filed
consents.json                the documents you accepted
subscriptions.json           your store purchases and entitlements

Not included: messages you received, reports about you, moderation notes and
internal flags, and other members' personal data beyond a first name.
`;

/**
 * ACC-140..145: the member's personal data export. `request` creates the row and queues the job;
 * `build` (the job) writes the ZIP to private storage and emails the link; a sweep expires old files.
 */
@Injectable()
export class DataExportService {
  private readonly logger = new Logger(DataExportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly config: ConfigService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
    @InjectQueue(USERS_QUEUE) private readonly queue: Queue<UsersJob>,
  ) {}

  latest(userId: string) {
    return this.prisma.dataExport.findFirst({ where: { userId }, orderBy: { requestedAt: 'desc' } });
  }

  /** ACC-140: one request per 24 hours; a failed one does not count. */
  async request(userId: string) {
    const last = await this.prisma.dataExport.findFirst({
      where: { userId, status: { not: DataExportStatus.FAILED } },
      orderBy: { requestedAt: 'desc' },
    });
    if (last) {
      const retryAt = new Date(last.requestedAt.getTime() + DATA_EXPORT.cooldownHours * HOUR_MS);
      if (retryAt.getTime() > Date.now()) throw new UserError(UserErrorCode.EXPORT_RATE_LIMITED, { retryAt });
    }

    const row = await this.prisma.dataExport.create({ data: { userId } });
    await this.queue.add(USERS_JOBS.buildDataExport, { exportId: row.id } satisfies BuildDataExportJob, {
      jobId: jobId(USERS_JOBS.buildDataExport, row.id),
    });
    this.logger.log(`data_export_requested userId=${userId} exportId=${row.id}`);
    return row;
  }

  /** ACC-143: a short-lived storage URL for the member's own, ready export. */
  async downloadUrl(userId: string, id: string): Promise<string> {
    const row = await this.prisma.dataExport.findFirst({ where: { id, userId } });
    if (!row) throw new UserError(UserErrorCode.NOT_FOUND);
    if (row.status === DataExportStatus.EXPIRED || (row.expiresAt && row.expiresAt.getTime() <= Date.now())) {
      throw new UserError(UserErrorCode.EXPORT_EXPIRED);
    }
    if (row.status !== DataExportStatus.READY || !row.storageKey)
      throw new UserError(UserErrorCode.EXPORT_NOT_READY);

    const { url } = await this.s3.createPresignedDownloadUrl({
      key: row.storageKey,
      bucket: row.bucket ?? undefined,
      expiresIn: DATA_EXPORT.downloadUrlTtlS,
    });
    return url;
  }

  /** The job: builds the ZIP, stores it, marks the row ready and emails the link (ACC-141, ACC-142). */
  async build(exportId: string): Promise<void> {
    const row = await this.prisma.dataExport.findUnique({ where: { id: exportId } });
    // Already done (retry after the mail step) or gone (account purged): nothing to build.
    if (!row || row.status !== DataExportStatus.PENDING) return;

    const dir = await mkdtemp(join(tmpdir(), 'hf-export-'));
    const zipPath = join(dir, `${exportId}.zip`);
    try {
      await this.writeZip(row.userId, zipPath);
      const { size } = await stat(zipPath);
      const key = storageKeys.dataExport(row.userId, exportId);
      const bucket = this.s3.getBucket();
      await this.s3.putObjectStream(key, createReadStream(zipPath), 'application/zip', size, bucket);

      const readyAt = new Date();
      const expiresAt = new Date(readyAt.getTime() + DATA_EXPORT.ttlDays * DAY_MS);
      await this.prisma.dataExport.update({
        where: { id: exportId },
        data: {
          status: DataExportStatus.READY,
          readyAt,
          expiresAt,
          storageKey: key,
          bucket,
          sizeBytes: size,
        },
      });
      await this.notify(row.userId, expiresAt);
      this.logger.log(`data_export_ready exportId=${exportId} bytes=${size}`);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  /** The queue gave up after its retries (ACC-144): the member can ask again at once. */
  async markFailed(exportId: string): Promise<void> {
    await this.prisma.dataExport.updateMany({
      where: { id: exportId, status: DataExportStatus.PENDING },
      data: { status: DataExportStatus.FAILED },
    });
  }

  /** ACC-144: hourly. Expired files are deleted from storage; the row stays. */
  async expireDue(): Promise<number> {
    const due = await this.prisma.dataExport.findMany({
      where: { status: DataExportStatus.READY, expiresAt: { lte: new Date() } },
      take: 200,
    });
    for (const row of due) {
      if (row.storageKey) await this.s3.deleteObject(row.storageKey, row.bucket ?? undefined);
      await this.prisma.dataExport.update({
        where: { id: row.id },
        data: { status: DataExportStatus.EXPIRED, storageKey: null, bucket: null },
      });
    }
    return due.length;
  }

  /** ACC-144: the account purge removes every export row and file. */
  async deleteAllFor(userId: string): Promise<void> {
    const rows = await this.prisma.dataExport.findMany({ where: { userId } });
    for (const row of rows) {
      if (row.storageKey) await this.s3.deleteObject(row.storageKey, row.bucket ?? undefined);
    }
    await this.prisma.dataExport.deleteMany({ where: { userId } });
  }

  private async notify(userId: string, expiresAt: Date): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, locale: true },
    });
    if (!user) return;
    const base = this.config.getOrThrow<string>('publicWebUrl');
    // The file is already stored: a mail failure must not fail the export, the status screen still shows it.
    await this.email
      .send('data-export-ready', user.email, {
        downloadUrl: `${base}/app/settings/data`,
        expiresAt: expiresAt.toISOString(),
        locale: user.locale === Locale.VI ? 'vi' : 'en',
      })
      .catch((error: Error) =>
        this.logger.warn(`data_export_mail_failed userId=${userId}: ${error.message}`),
      );
  }

  private async writeZip(userId: string, zipPath: string): Promise<void> {
    const out = createWriteStream(zipPath);
    const zip = new ZipArchive({ zlib: { level: 6 } });
    const done = new Promise<void>((resolve, reject) => {
      out.on('close', resolve);
      out.on('error', reject);
      zip.on('error', reject);
    });
    zip.pipe(out);

    const json = (name: string, data: unknown) => zip.append(JSON.stringify(data, null, 2), { name });
    const data = await this.collect(userId);
    for (const [name, value] of Object.entries(data.files)) json(name, value);
    zip.append(README, { name: 'README.txt' });
    json(
      'photos/photos.json',
      data.photos.map(({ storageKey: _k, bucket: _b, ...rest }) => rest),
    );
    for (const photo of data.photos) {
      const ext =
        photo.contentType === 'image/png' ? 'png' : photo.contentType === 'image/webp' ? 'webp' : 'jpg';
      const body = await this.s3.getObjectStream(photo.storageKey, photo.bucket);
      zip.append(body, { name: `photos/photo-${String(photo.position + 1).padStart(2, '0')}.${ext}` });
    }

    await zip.finalize();
    await done;
  }

  /** The JSON documents of ACC-141. Other members appear by first name only. */
  private async collect(userId: string) {
    const db = this.prisma;
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    const [
      identities,
      profile,
      discovery,
      photos,
      matches,
      swipes,
      blocks,
      reports,
      consents,
      transactions,
      entitlements,
      messages,
    ] = await Promise.all([
      db.identity.findMany({ where: { userId } }),
      db.profile.findUnique({ where: { userId } }),
      db.discoveryPreference.findUnique({ where: { userId } }),
      db.photo.findMany({ where: { userId, deletedAt: null }, orderBy: { position: 'asc' } }),
      db.match.findMany({
        where: { OR: [{ userLowId: userId }, { userHighId: userId }] },
        orderBy: { createdAt: 'asc' },
      }),
      db.swipe.findMany({ where: { swiperId: userId }, orderBy: { createdAt: 'asc' } }),
      db.block.findMany({ where: { blockerId: userId }, orderBy: { createdAt: 'asc' } }),
      db.report.findMany({ where: { reporterId: userId }, orderBy: { createdAt: 'asc' } }),
      db.consent.findMany({ where: { userId }, orderBy: { acceptedAt: 'asc' } }),
      db.storeTransaction.findMany({ where: { userId }, orderBy: { purchasedAt: 'asc' } }),
      db.entitlement.findMany({ where: { userId }, orderBy: { startsAt: 'asc' } }),
      db.message.findMany({
        where: { senderId: userId, deletedAt: null, unsentAt: null },
        orderBy: { createdAt: 'asc' },
        include: { conversation: { select: { matchId: true } } },
      }),
    ]);

    // NOL-67: prompts, the video's metadata and the cached Spotify data; never the tokens.
    const [prompts, video, spotify] = await Promise.all([
      db.profilePrompt.findMany({
        where: { userId },
        orderBy: { position: 'asc' },
        select: { promptKey: true, answer: true },
      }),
      db.profileVideo.findFirst({
        where: { userId, deletedAt: null },
        select: { durationMs: true, contentType: true, moderationStatus: true, createdAt: true },
      }),
      db.connectedAccount.findMany({
        where: { userId },
        select: { provider: true, displayName: true, topArtists: true, anthem: true, createdAt: true },
      }),
    ]);

    const otherOf = (m: { userLowId: string; userHighId: string }) =>
      m.userLowId === userId ? m.userHighId : m.userLowId;
    const otherIds = new Set<string>([
      ...matches.map(otherOf),
      ...swipes.map((s) => s.targetId),
      ...blocks.map((b) => b.blockedId),
      ...reports.map((r) => r.reportedId),
    ]);
    const names = new Map(
      (
        await db.user.findMany({
          where: { id: { in: [...otherIds] } },
          select: { id: true, firstName: true },
        })
      ).map((u) => [u.id, u.firstName]),
    );
    const firstName = (id: string) => names.get(id) ?? null;
    const matchById = new Map(matches.map((m) => [m.id, m]));

    return {
      photos,
      files: {
        'account.json': {
          id: user.id,
          email: user.email,
          phone: user.phone,
          firstName: user.firstName,
          birthday: user.birthday ? dateOnlyFromDate(user.birthday) : null,
          gender: user.gender,
          interestedIn: user.interestedIn,
          locale: user.locale,
          timeZone: user.timeZone,
          status: user.status,
          location:
            user.lat != null && user.lng != null
              ? { lat: user.lat, lng: user.lng, updatedAt: user.locationUpdatedAt }
              : null,
          createdAt: user.createdAt,
          onboardingCompletedAt: user.onboardingCompletedAt,
          signInMethods: identities.map((i) => ({
            provider: i.provider,
            email: i.email,
            linkedAt: i.createdAt,
          })),
        },
        'profile.json': { profile, prompts, video, connectedAccounts: spotify, discoverySettings: discovery },
        'matches.json': matches.map((m) => ({
          id: m.id,
          withFirstName: firstName(otherOf(m)),
          matchedAt: m.createdAt,
          superLike: m.isSuperLike,
          endedAt: m.unmatchedAt,
          endedByMe: m.unmatchedById === userId,
        })),
        'messages.json': messages.map((m) => {
          const match = matchById.get(m.conversation.matchId);
          return {
            id: m.id,
            conversationId: m.conversationId,
            toFirstName: match ? firstName(otherOf(match)) : null,
            kind: m.kind,
            text: m.kind === 'TEXT' ? m.text : null,
            sentAt: m.createdAt,
          };
        }),
        'swipes.json': swipes.map((s) => ({
          action: s.action,
          onFirstName: firstName(s.targetId),
          at: s.createdAt,
        })),
        'blocks_reports_made.json': {
          blocks: blocks.map((b) => ({ firstName: firstName(b.blockedId), at: b.createdAt })),
          reports: reports.map((r) => ({
            aboutFirstName: firstName(r.reportedId),
            reasons: r.reasons,
            details: r.details,
            context: r.context,
            status: r.status,
            at: r.createdAt,
          })),
        },
        'consents.json': consents.map((c) => ({
          document: c.document,
          version: c.version,
          acceptedAt: c.acceptedAt,
          platform: c.platform,
          appVersion: c.appVersion,
        })),
        'subscriptions.json': {
          transactions: transactions.map((t) => ({
            store: t.store,
            productId: t.productId,
            environment: t.environment,
            purchasedAt: t.purchasedAt,
            expiresAt: t.expiresAt,
            autoRenew: t.autoRenew,
            status: t.status,
            revokedAt: t.revokedAt,
          })),
          entitlements: entitlements.map((e) => ({
            plan: e.plan,
            startsAt: e.startsAt,
            expiresAt: e.expiresAt,
            status: e.status,
          })),
        },
      },
    };
  }
}
