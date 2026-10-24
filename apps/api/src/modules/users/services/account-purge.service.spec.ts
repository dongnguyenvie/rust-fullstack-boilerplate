import { Logger } from '@nestjs/common';
import { MemberStatus } from '@repo/core';
import { createEventsSpy, createPrismaMock, useFixedClock, useRealClock, type PrismaMock } from '@test/index';
import { storageKeys } from '@core/s3/storage-keys';
import { USER_EVENTS } from '../users.events';
import { USER_DATA_REGISTRY } from '../user-data.registry';
import { AccountPurgeService } from './account-purge.service';

const PURGE_JOB_FILE = 'users/services/account-purge.service.ts';
const DATA_EXPORT_FILE = 'users/services/data-export.service.ts';

const accessor = (model: string) => model.charAt(0).toLowerCase() + model.slice(1);
const purgeEntries = Object.entries(USER_DATA_REGISTRY).flatMap(([model, fate]) =>
  'purge' in fate ? [[model, fate.purge] as const] : [],
);
const byJob = purgeEntries.filter(([, file]) => file === PURGE_JOB_FILE).map(([model]) => model);
const byListener = purgeEntries
  .filter(([, file]) => file !== PURGE_JOB_FILE && file !== DATA_EXPORT_FILE)
  .map(([model]) => model);

describe('AccountPurgeService', () => {
  let prisma: PrismaMock;
  let s3: { deleteObject: jest.Mock };
  let deletion: { schedulePurge: jest.Mock };
  let dataExport: { deleteAllFor: jest.Mock };
  let events: ReturnType<typeof createEventsSpy>;
  let job: AccountPurgeService;
  let clock: ReturnType<typeof useFixedClock>;

  const past = () => new Date(clock.now().getTime() - 1);
  const due = (o: Record<string, unknown> = {}) =>
    prisma.user.findUnique.mockResolvedValue({
      status: MemberStatus.DELETED,
      purgeAfter: past(),
      purgedAt: null,
      ...o,
    } as never);

  beforeAll(() => Logger.overrideLogger(false));

  beforeEach(() => {
    clock = useFixedClock();
    prisma = createPrismaMock();
    s3 = { deleteObject: jest.fn(async () => undefined) };
    deletion = { schedulePurge: jest.fn(async () => undefined) };
    dataExport = { deleteAllFor: jest.fn(async () => undefined) };
    events = createEventsSpy();
    prisma.file.findMany.mockResolvedValue([]);
    prisma.photo.findMany.mockResolvedValue([]);
    job = new AccountPurgeService(prisma, s3 as never, deletion as never, events, dataExport as never);
  });

  afterEach(useRealClock);

  const expectNothingPurged = () => {
    expect(dataExport.deleteAllFor).not.toHaveBeenCalled();
    expect(s3.deleteObject).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(events.named(USER_EVENTS.purged)).toHaveLength(0);
  };

  describe('registry coverage (ACC-61, ENG-129)', () => {
    it('the registry assigns models to the purge job', () => {
      expect(byJob.length).toBeGreaterThan(0);
    });

    it.each(byJob)('ACC-61: deletes every %s row of the member', async (model) => {
      due();
      await job.run('u1');
      const delegate = (prisma as unknown as Record<string, { deleteMany: jest.Mock }>)[accessor(model)]!;
      expect(delegate.deleteMany).toHaveBeenCalledTimes(1);
      const [arg] = delegate.deleteMany.mock.calls[0]!;
      expect(Object.values((arg as { where: Record<string, unknown> }).where)).toContain('u1');
    });

    it('ACC-61: deletes the data exports through DataExportService (rows and stored files)', async () => {
      expect(purgeEntries.some(([, file]) => file === DATA_EXPORT_FILE)).toBe(true);
      due();
      await job.run('u1');
      expect(dataExport.deleteAllFor).toHaveBeenCalledWith('u1');
    });

    it(`ACC-61: emits users.purged so the ${byListener.length} models purged by other modules are removed`, async () => {
      expect(byListener.length).toBeGreaterThan(0);
      due();
      await job.run('u1');
      expect(events.named(USER_EVENTS.purged)).toEqual([
        { event: USER_EVENTS.purged, payload: { userId: 'u1' } },
      ]);
    });

    it('ACC-61: keeps the User row (registry keep) as an anonymised tombstone marked purgedAt', async () => {
      expect('keep' in USER_DATA_REGISTRY.User!).toBe(true);
      due();
      await job.run('u1');
      expect(prisma.user.delete).not.toHaveBeenCalled();
      expect(prisma.user.deleteMany).not.toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: {
          email: 'deleted+u1@purged.invalid',
          phone: null,
          name: null,
          firstName: null,
          birthday: null,
          birthdayConfirmedAt: null,
          gender: null,
          interestedIn: [],
          lat: null,
          lng: null,
          locationUpdatedAt: null,
          deletionReason: null,
          purgedAt: clock.now(),
        },
      });
    });

    it('ACC-61: removes the rows and the tombstone update in one transaction', async () => {
      due();
      await job.run('u1');
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  it('ACC-61: removes every stored file of the member and the derived blurred photo copies', async () => {
    due();
    prisma.file.findMany.mockResolvedValue([
      { id: 'f1', storageKey: 'photos/a.jpg', bucket: 'b1' },
      { id: 'f2', storageKey: 'videos/b.mp4', bucket: 'b2' },
    ] as never);
    prisma.photo.findMany.mockResolvedValue([{ id: 'p1' }, { id: 'p2' }] as never);

    await job.run('u1');

    expect(prisma.file.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ownerUserId: 'u1' } }),
    );
    expect(s3.deleteObject.mock.calls).toEqual([
      ['photos/a.jpg', 'b1'],
      ['videos/b.mp4', 'b2'],
      [storageKeys.blur('u1', 'p1')],
      [storageKeys.blur('u1', 'p2')],
    ]);
  });

  it('ACC-61: storage goes first, so a failing S3 delete leaves the rows for the retry', async () => {
    due();
    prisma.file.findMany.mockResolvedValue([{ id: 'f1', storageKey: 'k', bucket: 'b' }] as never);
    s3.deleteObject.mockRejectedValue(new Error('s3 down'));

    await expect(job.run('u1')).rejects.toThrow('s3 down');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(events.named(USER_EVENTS.purged)).toHaveLength(0);
  });

  it.each([
    ['the user is gone', null],
    ['the account was restored', { status: MemberStatus.ACTIVE, purgeAfter: null, purgedAt: null }],
    [
      'the account is already purged',
      { status: MemberStatus.DELETED, purgeAfter: new Date(0), purgedAt: new Date(0) },
    ],
    ['purgeAfter is missing', { status: MemberStatus.DELETED, purgeAfter: null, purgedAt: null }],
  ])('ACC-61: does nothing when %s', async (_label, row) => {
    prisma.user.findUnique.mockResolvedValue(row as never);
    await job.run('u1');
    expectNothingPurged();
    expect(deletion.schedulePurge).not.toHaveBeenCalled();
  });

  it('ACC-61: only accounts past purgeAfter are purged; an early run re-schedules for the current date', async () => {
    const later = new Date(clock.now().getTime() + 60_000);
    due({ purgeAfter: later });
    await job.run('u1');
    expect(deletion.schedulePurge).toHaveBeenCalledWith('u1', later);
    expectNothingPurged();
  });

  it('ACC-61: purges an account whose purgeAfter is exactly now', async () => {
    due({ purgeAfter: clock.now() });
    await job.run('u1');
    expect(prisma.user.update).toHaveBeenCalled();
    expect(deletion.schedulePurge).not.toHaveBeenCalled();
  });
});
