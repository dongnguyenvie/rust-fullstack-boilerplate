import { Readable } from 'node:stream';
import { inflateRawSync } from 'node:zlib';
import { getQueueToken } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { DataExportStatus, Locale, UserErrorCode } from '@repo/core';
import {
  buildMatch,
  buildMessage,
  buildPhoto,
  buildUser,
  createConfigFake,
  createPrismaMock,
  createQueueFake,
  createTestingModule,
  type PrismaMock,
  type QueueFake,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import type { DataExport } from '@core/prisma';
import { EMAIL_SERVICE } from '@core/email/email.service.interface';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { QUEUES } from '@jobs/contracts';
import { UsersProducer } from '@jobs/producers';
import { DataExportService } from './data-export.service';

const USER_ID = 'user-1';
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function buildExport(o: Partial<DataExport> = {}): DataExport {
  return {
    id: 'exp-1',
    userId: USER_ID,
    status: DataExportStatus.PENDING,
    requestedAt: TEST_NOW,
    readyAt: null,
    expiresAt: null,
    storageKey: null,
    bucket: null,
    sizeBytes: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as DataExport;
}

/** Minimal ZIP reader (central directory + raw inflate) so the archive the job builds can be inspected. */
function readZip(buf: Buffer): Map<string, Buffer> {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const compressed = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + compressed);
    files.set(name, method === 8 ? inflateRawSync(raw) : Buffer.from(raw));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

async function drain(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

describe('DataExportService', () => {
  let service: DataExportService;
  let prisma: PrismaMock;
  let queue: QueueFake;
  const s3 = {
    getBucket: jest.fn(() => 'private-bucket'),
    putObjectStream: jest.fn(),
    getObjectStream: jest.fn(),
    createPresignedDownloadUrl: jest.fn(),
    deleteObject: jest.fn(),
  };
  const email = { send: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    queue = createQueueFake();
    email.send.mockResolvedValue(undefined);
    s3.deleteObject.mockResolvedValue(undefined);
    const module = await createTestingModule(
      [DataExportService, UsersProducer],
      [
        { token: PrismaService, useValue: prisma },
        { token: S3Service, useValue: s3 },
        { token: ConfigService, useValue: createConfigFake({ publicWebUrl: 'https://app.test' }) },
        { token: EMAIL_SERVICE, useValue: email },
        { token: getQueueToken(QUEUES.users.name), useValue: queue },
      ],
    );
    service = module.get(DataExportService);
  });

  afterEach(useRealClock);

  describe('latest', () => {
    it('ACC-145: returns the member’s most recent export', async () => {
      const row = buildExport();
      prisma.dataExport.findFirst.mockResolvedValue(row);

      await expect(service.latest(USER_ID)).resolves.toBe(row);
      expect(prisma.dataExport.findFirst).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        orderBy: { requestedAt: 'desc' },
      });
    });
  });

  describe('request', () => {
    it('ACC-140: creates a PENDING row and queues the build job keyed by the export id', async () => {
      useFixedClock();
      prisma.dataExport.findFirst.mockResolvedValue(null);
      prisma.dataExport.create.mockResolvedValue(buildExport({ id: 'exp-9' }));

      const row = await service.request(USER_ID);

      expect(row.id).toBe('exp-9');
      expect(prisma.dataExport.create).toHaveBeenCalledWith({ data: { userId: USER_ID } });
      expect(queue.named(QUEUES.users.jobs.buildDataExport)).toEqual([
        {
          name: QUEUES.users.jobs.buildDataExport,
          data: { exportId: 'exp-9' },
          opts: { jobId: 'users:build-data-export:exp-9' },
        },
      ]);
    });

    it('ACC-140: the 24 h window counts from the latest non-FAILED export', async () => {
      useFixedClock();
      prisma.dataExport.findFirst.mockResolvedValue(null);
      prisma.dataExport.create.mockResolvedValue(buildExport());

      await service.request(USER_ID);

      expect(prisma.dataExport.findFirst).toHaveBeenCalledWith({
        where: { userId: USER_ID, status: { not: DataExportStatus.FAILED } },
        orderBy: { requestedAt: 'desc' },
      });
    });

    it('ACC-140: refuses a second request within 24 h with EXPORT_RATE_LIMITED and retryAt', async () => {
      const { now } = useFixedClock();
      const requestedAt = new Date(now().getTime() - 23 * HOUR);
      prisma.dataExport.findFirst.mockResolvedValue(
        buildExport({ requestedAt, status: DataExportStatus.READY }),
      );

      const error = await service.request(USER_ID).catch((e: unknown) => e);

      expect(error).toMatchObject({ code: UserErrorCode.EXPORT_RATE_LIMITED });
      expect((error as { getResponse(): { retryAt: Date } }).getResponse().retryAt).toEqual(
        new Date(requestedAt.getTime() + DAY),
      );
      expect(prisma.dataExport.create).not.toHaveBeenCalled();
      expect(queue.jobs).toHaveLength(0);
    });

    it('ACC-140: allows a new request once 24 h have passed', async () => {
      const { now } = useFixedClock();
      prisma.dataExport.findFirst.mockResolvedValue(
        buildExport({ requestedAt: new Date(now().getTime() - DAY) }),
      );
      prisma.dataExport.create.mockResolvedValue(buildExport({ id: 'exp-2' }));

      await expect(service.request(USER_ID)).resolves.toMatchObject({ id: 'exp-2' });
    });
  });

  describe('downloadUrl', () => {
    const ready = (o: Partial<DataExport> = {}) =>
      buildExport({
        status: DataExportStatus.READY,
        storageKey: `exports/${USER_ID}/exp-1.zip`,
        bucket: 'private-bucket',
        readyAt: TEST_NOW,
        expiresAt: new Date(TEST_NOW.getTime() + 7 * DAY),
        ...o,
      });

    beforeEach(() => useFixedClock());

    it('ACC-143: returns a storage URL valid 5 minutes for the member’s own ready export', async () => {
      prisma.dataExport.findFirst.mockResolvedValue(ready());
      s3.createPresignedDownloadUrl.mockResolvedValue({ url: 'https://s3.test/get' });

      await expect(service.downloadUrl(USER_ID, 'exp-1')).resolves.toBe('https://s3.test/get');
      expect(prisma.dataExport.findFirst).toHaveBeenCalledWith({ where: { id: 'exp-1', userId: USER_ID } });
      expect(s3.createPresignedDownloadUrl).toHaveBeenCalledWith({
        key: `exports/${USER_ID}/exp-1.zip`,
        bucket: 'private-bucket',
        expiresIn: 300,
      });
    });

    it('ACC-143: a foreign or unknown id is NOT_FOUND', async () => {
      prisma.dataExport.findFirst.mockResolvedValue(null);
      await expect(service.downloadUrl(USER_ID, 'nope')).rejects.toMatchObject({
        code: UserErrorCode.NOT_FOUND,
      });
    });

    it('ACC-143: an EXPIRED export is EXPORT_EXPIRED', async () => {
      prisma.dataExport.findFirst.mockResolvedValue(
        ready({ status: DataExportStatus.EXPIRED, storageKey: null }),
      );
      await expect(service.downloadUrl(USER_ID, 'exp-1')).rejects.toMatchObject({
        code: UserErrorCode.EXPORT_EXPIRED,
      });
    });

    it('ACC-143: a READY export past expires_at (sweep not yet run) is EXPORT_EXPIRED', async () => {
      prisma.dataExport.findFirst.mockResolvedValue(ready({ expiresAt: TEST_NOW }));
      await expect(service.downloadUrl(USER_ID, 'exp-1')).rejects.toMatchObject({
        code: UserErrorCode.EXPORT_EXPIRED,
      });
      expect(s3.createPresignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('ACC-143: a PENDING or FAILED export is EXPORT_NOT_READY', async () => {
      prisma.dataExport.findFirst.mockResolvedValue(buildExport({ status: DataExportStatus.PENDING }));
      await expect(service.downloadUrl(USER_ID, 'exp-1')).rejects.toMatchObject({
        code: UserErrorCode.EXPORT_NOT_READY,
      });
      prisma.dataExport.findFirst.mockResolvedValue(buildExport({ status: DataExportStatus.FAILED }));
      await expect(service.downloadUrl(USER_ID, 'exp-1')).rejects.toMatchObject({
        code: UserErrorCode.EXPORT_NOT_READY,
      });
    });

    it('ACC-143: a READY row without a file is EXPORT_NOT_READY', async () => {
      prisma.dataExport.findFirst.mockResolvedValue(ready({ storageKey: null }));
      await expect(service.downloadUrl(USER_ID, 'exp-1')).rejects.toMatchObject({
        code: UserErrorCode.EXPORT_NOT_READY,
      });
    });
  });

  describe('build', () => {
    const OTHER = 'user-2';
    const user = buildUser({ id: USER_ID, email: 'me@example.test', locale: Locale.VI, firstName: 'Me' });
    const match = buildMatch({ id: 'm1', userLowId: USER_ID, userHighId: OTHER });
    const photo = buildPhoto({
      userId: USER_ID,
      position: 0,
      contentType: 'image/png',
      storageKey: 'photos/me.png',
      bucket: 'b',
    });
    const message = buildMessage({ id: 'msg-1', conversationId: 'c1', senderId: USER_ID, text: 'hi there' });
    let uploaded: Buffer | undefined;

    function seed() {
      prisma.dataExport.findUnique.mockResolvedValue(buildExport());
      prisma.user.findUniqueOrThrow.mockResolvedValue(user);
      prisma.user.findUnique.mockResolvedValue({ email: user.email, locale: Locale.VI } as never);
      prisma.user.findMany.mockResolvedValue([{ id: OTHER, firstName: 'Alex' }] as never);
      prisma.identity.findMany.mockResolvedValue([
        { provider: 'EMAIL', email: user.email, createdAt: TEST_NOW, refreshTokenEnc: 'secret-token' },
      ] as never);
      prisma.profile.findUnique.mockResolvedValue(null);
      prisma.discoveryPreference.findUnique.mockResolvedValue(null);
      prisma.photo.findMany.mockResolvedValue([photo]);
      prisma.match.findMany.mockResolvedValue([match]);
      prisma.swipe.findMany.mockResolvedValue([
        { targetId: OTHER, action: 'LIKE', createdAt: TEST_NOW },
      ] as never);
      prisma.block.findMany.mockResolvedValue([{ blockedId: OTHER, createdAt: TEST_NOW }] as never);
      prisma.report.findMany.mockResolvedValue([
        {
          reportedId: OTHER,
          reasons: ['SPAM'],
          details: 'd',
          context: 'PROFILE',
          status: 'OPEN',
          createdAt: TEST_NOW,
        },
      ] as never);
      prisma.consent.findMany.mockResolvedValue([
        { document: 'TERMS', version: '1', acceptedAt: TEST_NOW, platform: 'IOS', appVersion: '1.0.0' },
      ] as never);
      prisma.storeTransaction.findMany.mockResolvedValue([
        {
          store: 'APP_STORE',
          productId: 'gold',
          environment: 'PRODUCTION',
          purchasedAt: TEST_NOW,
          expiresAt: null,
          autoRenew: true,
          status: 'ACTIVE',
          revokedAt: null,
          receipt: 'raw',
        },
      ] as never);
      prisma.entitlement.findMany.mockResolvedValue([
        { plan: 'GOLD', startsAt: TEST_NOW, expiresAt: null, status: 'ACTIVE' },
      ] as never);
      prisma.message.findMany.mockResolvedValue([{ ...message, conversation: { matchId: 'm1' } }] as never);
      prisma.profilePrompt.findMany.mockResolvedValue([]);
      prisma.profileVideo.findFirst.mockResolvedValue(null);
      prisma.connectedAccount.findMany.mockResolvedValue([]);
      s3.getObjectStream.mockImplementation(async () => Readable.from([Buffer.from('PNGDATA')]));
      s3.putObjectStream.mockImplementation(async (_key: string, body: Readable) => {
        uploaded = await drain(body);
      });
    }

    beforeEach(() => {
      uploaded = undefined;
      useFixedClock();
      seed();
    });

    it('ACC-141: stores the ZIP under the private exports/<userId>/<exportId>.zip key', async () => {
      await service.build('exp-1');

      expect(s3.putObjectStream).toHaveBeenCalledWith(
        `exports/${USER_ID}/exp-1.zip`,
        expect.any(Readable),
        'application/zip',
        uploaded!.length,
        'private-bucket',
      );
    });

    it('ACC-141: the archive holds the JSON documents, README and photo originals; others by first name only', async () => {
      await service.build('exp-1');

      const files = readZip(uploaded!);
      expect([...files.keys()].sort()).toEqual(
        [
          'README.txt',
          'account.json',
          'blocks_reports_made.json',
          'consents.json',
          'matches.json',
          'messages.json',
          'photos/photo-01.png',
          'photos/photos.json',
          'profile.json',
          'subscriptions.json',
          'swipes.json',
        ].sort(),
      );
      const json = (name: string) => JSON.parse(files.get(name)!.toString('utf8'));
      expect(json('account.json')).toMatchObject({
        id: USER_ID,
        email: 'me@example.test',
        signInMethods: [{ provider: 'EMAIL', email: user.email }],
      });
      expect(files.get('account.json')!.toString()).not.toContain('secret-token');
      expect(json('matches.json')).toEqual([
        expect.objectContaining({ id: 'm1', withFirstName: 'Alex', endedByMe: false }),
      ]);
      expect(json('matches.json')[0]).not.toHaveProperty('userHighId');
      expect(json('messages.json')).toEqual([
        expect.objectContaining({ id: 'msg-1', toFirstName: 'Alex', text: 'hi there' }),
      ]);
      expect(json('blocks_reports_made.json')).toEqual({
        blocks: [expect.objectContaining({ firstName: 'Alex' })],
        reports: [expect.objectContaining({ aboutFirstName: 'Alex', reasons: ['SPAM'] })],
      });
      expect(json('consents.json')).toEqual([expect.objectContaining({ document: 'TERMS', version: '1' })]);
      expect(json('subscriptions.json').transactions[0]).toMatchObject({
        store: 'APP_STORE',
        productId: 'gold',
      });
      expect(json('subscriptions.json').transactions[0]).not.toHaveProperty('receipt');
      expect(json('subscriptions.json').entitlements).toEqual([expect.objectContaining({ plan: 'GOLD' })]);
      expect(json('swipes.json')).toEqual([expect.objectContaining({ action: 'LIKE', onFirstName: 'Alex' })]);
      const photos = json('photos/photos.json');
      expect(photos[0]).not.toHaveProperty('storageKey');
      expect(photos[0]).not.toHaveProperty('bucket');
      expect(files.get('photos/photo-01.png')!.toString()).toBe('PNGDATA');
      expect(s3.getObjectStream).toHaveBeenCalledWith('photos/me.png', 'b');
    });

    it('ACC-142: marks the row READY with expires_at = ready_at + 7 days and the stored file', async () => {
      await service.build('exp-1');

      expect(prisma.dataExport.update).toHaveBeenCalledWith({
        where: { id: 'exp-1' },
        data: {
          status: DataExportStatus.READY,
          readyAt: TEST_NOW,
          expiresAt: new Date(TEST_NOW.getTime() + 7 * DAY),
          storageKey: `exports/${USER_ID}/exp-1.zip`,
          bucket: 'private-bucket',
          sizeBytes: uploaded!.length,
        },
      });
    });

    it('ACC-142: emails data-export-ready in the member’s language with a link to the data page, no storage URL', async () => {
      await service.build('exp-1');

      expect(email.send).toHaveBeenCalledWith('data-export-ready', 'me@example.test', {
        downloadUrl: 'https://app.test/app/settings/data',
        expiresAt: new Date(TEST_NOW.getTime() + 7 * DAY).toISOString(),
        locale: 'vi',
      });
    });

    it('ACC-142: a mail failure does not fail the export', async () => {
      email.send.mockRejectedValue(new Error('smtp down'));
      await expect(service.build('exp-1')).resolves.toBeUndefined();
      expect(prisma.dataExport.update).toHaveBeenCalled();
    });

    it('ACC-142: no mail when the member is gone by the time the file is stored', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await service.build('exp-1');
      expect(email.send).not.toHaveBeenCalled();
    });

    it('ACC-144: a row that is no longer PENDING (retry after success) or gone builds nothing', async () => {
      prisma.dataExport.findUnique.mockResolvedValue(buildExport({ status: DataExportStatus.READY }));
      await service.build('exp-1');
      prisma.dataExport.findUnique.mockResolvedValue(null);
      await service.build('exp-1');

      expect(s3.putObjectStream).not.toHaveBeenCalled();
      expect(prisma.dataExport.update).not.toHaveBeenCalled();
    });

    it('ACC-144: an upload failure propagates so the queue retries, and the row stays PENDING', async () => {
      s3.putObjectStream.mockRejectedValue(new Error('s3 down'));
      await expect(service.build('exp-1')).rejects.toThrow('s3 down');
      expect(prisma.dataExport.update).not.toHaveBeenCalled();
    });
  });

  describe('markFailed', () => {
    it('ACC-144: a job that gave up sets a PENDING row to FAILED', async () => {
      await service.markFailed('exp-1');
      expect(prisma.dataExport.updateMany).toHaveBeenCalledWith({
        where: { id: 'exp-1', status: DataExportStatus.PENDING },
        data: { status: DataExportStatus.FAILED },
      });
    });
  });

  describe('expireDue', () => {
    it('ACC-144: deletes due files from storage, marks the rows EXPIRED with no file key, keeps the rows', async () => {
      const { now } = useFixedClock();
      prisma.dataExport.findMany.mockResolvedValue([
        buildExport({ id: 'a', status: DataExportStatus.READY, storageKey: 'exports/u/a.zip', bucket: 'b1' }),
        buildExport({ id: 'b', status: DataExportStatus.READY, storageKey: null }),
      ]);

      await expect(service.expireDue()).resolves.toBe(2);

      expect(prisma.dataExport.findMany).toHaveBeenCalledWith({
        where: { status: DataExportStatus.READY, expiresAt: { lte: now() } },
        take: 200,
      });
      expect(s3.deleteObject).toHaveBeenCalledTimes(1);
      expect(s3.deleteObject).toHaveBeenCalledWith('exports/u/a.zip', 'b1');
      for (const id of ['a', 'b']) {
        expect(prisma.dataExport.update).toHaveBeenCalledWith({
          where: { id },
          data: { status: DataExportStatus.EXPIRED, storageKey: null, bucket: null },
        });
      }
      expect(prisma.dataExport.delete).not.toHaveBeenCalled();
    });
  });

  describe('deleteAllFor', () => {
    it('ACC-144: the account purge deletes every export file and row', async () => {
      prisma.dataExport.findMany.mockResolvedValue([
        buildExport({ id: 'a', storageKey: 'exports/u/a.zip', bucket: null }),
        buildExport({ id: 'b', storageKey: null }),
      ]);

      await service.deleteAllFor(USER_ID);

      expect(s3.deleteObject).toHaveBeenCalledTimes(1);
      expect(s3.deleteObject).toHaveBeenCalledWith('exports/u/a.zip', undefined);
      expect(prisma.dataExport.deleteMany).toHaveBeenCalledWith({ where: { userId: USER_ID } });
    });
  });
});
