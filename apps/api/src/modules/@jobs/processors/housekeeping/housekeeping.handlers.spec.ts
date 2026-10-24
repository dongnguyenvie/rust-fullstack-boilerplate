import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { ChatRetentionService } from '@modules/chats';
import { FilesService } from '@modules/files';
import { MatchExpiryService } from '@modules/matches';
import {
  PhotoScreeningIntakeService,
  QueueClaimsService,
  RejectedPhotosService,
  SuspensionExpiryService,
  VerificationService,
} from '@modules/moderation';
import { NotificationsService } from '@modules/notifications';
import { SpotifyService } from '@modules/profiles';
import { SafetyFlagsService } from '@modules/safety';
import {
  ReferralsService,
  SubscriptionsReconcileService,
  SubscriptionsService,
} from '@modules/subscriptions';
import { AccountDeletionService, DataExportService } from '@modules/users';
import { QUEUES, SCHEDULES } from '@jobs/contracts';
import { createTestingModule } from '@test/index';
import { HOUSEKEEPING_HANDLERS } from './housekeeping.handlers';
import { HousekeepingProcessor } from './housekeeping.processor';

const { jobs } = QUEUES.housekeeping;
const job = (name: string) => ({ name, data: {}, id: '1' }) as unknown as Job;

describe('housekeeping handlers (ENG-486)', () => {
  let processor: HousekeepingProcessor;
  const retention = { purgeClosed: jest.fn(), scrubUnsent: jest.fn() };
  const files = { cleanupOrphans: jest.fn() };
  const expiry = { sweep: jest.fn() };
  const screening = { sweepStuck: jest.fn() };
  const rejected = { purgeRejected: jest.fn() };
  const suspensions = { sweepExpiredSuspensions: jest.fn() };
  const claims = { sweepExpired: jest.fn() };
  const verification = { purgeSelfies: jest.fn() };
  const notifications = { purgeStaleTokens: jest.fn() };
  const spotify = { refreshStale: jest.fn() };
  const flags = { nightlyLikeRatio: jest.fn(), purgeOldSentAnyway: jest.fn() };
  const subscriptions = { sweepExpired: jest.fn() };
  const reconcile = { reconcileAll: jest.fn() };
  const referrals = { settleDue: jest.fn() };
  const deletion = { requeueOverduePurges: jest.fn() };
  const exports = { expireDue: jest.fn() };

  beforeAll(() => Logger.overrideLogger(false));

  beforeEach(async () => {
    for (const mock of [
      retention.purgeClosed,
      retention.scrubUnsent,
      expiry.sweep,
      notifications.purgeStaleTokens,
    ])
      mock.mockResolvedValue(2);
    deletion.requeueOverduePurges.mockResolvedValue(0);
    const module = await createTestingModule(
      [HousekeepingProcessor, ...HOUSEKEEPING_HANDLERS],
      [
        { token: ChatRetentionService, useValue: retention },
        { token: FilesService, useValue: files },
        { token: MatchExpiryService, useValue: expiry },
        { token: PhotoScreeningIntakeService, useValue: screening },
        { token: RejectedPhotosService, useValue: rejected },
        { token: SuspensionExpiryService, useValue: suspensions },
        { token: QueueClaimsService, useValue: claims },
        { token: VerificationService, useValue: verification },
        { token: NotificationsService, useValue: notifications },
        { token: SpotifyService, useValue: spotify },
        { token: SafetyFlagsService, useValue: flags },
        { token: SubscriptionsService, useValue: subscriptions },
        { token: SubscriptionsReconcileService, useValue: reconcile },
        { token: ReferralsService, useValue: referrals },
        { token: AccountDeletionService, useValue: deletion },
        { token: DataExportService, useValue: exports },
      ],
    );
    processor = module.get(HousekeepingProcessor);
  });

  it.each([
    ['CHA-27', jobs.chatsRetention, () => retention.purgeClosed],
    ['CHA-93', jobs.chatsRetention, () => retention.scrubUnsent],
    ['files', jobs.filesCleanup, () => files.cleanupOrphans],
    ['MAT-62', jobs.matchesExpirySweep, () => expiry.sweep],
    ['MOD-3', jobs.moderationScreeningSweep, () => screening.sweepStuck],
    ['MOD rejected', jobs.moderationRejectedPurge, () => rejected.purgeRejected],
    ['MOD suspension', jobs.moderationSuspensionSweep, () => suspensions.sweepExpiredSuspensions],
    ['MOD claims', jobs.moderationClaimSweep, () => claims.sweepExpired],
    ['MOD-67', jobs.moderationSelfiePurge, () => verification.purgeSelfies],
    ['NTF-10', jobs.notificationsTokenPurge, () => notifications.purgeStaleTokens],
    ['PRO-163', jobs.profilesSpotifyRefresh, () => spotify.refreshStale],
    ['SAF-26', jobs.safetyLikeRatio, () => flags.nightlyLikeRatio],
    ['CHA-65', jobs.safetySentAnywayPurge, () => flags.purgeOldSentAnyway],
    ['SUB-15', jobs.subscriptionsExpirySweep, () => subscriptions.sweepExpired],
    ['SUB-14', jobs.subscriptionsReconcile, () => reconcile.reconcileAll],
    ['SUB-33', jobs.subscriptionsReferralsSettle, () => referrals.settleDue],
    ['ACC-108', jobs.usersPurgeSweep, () => deletion.requeueOverduePurges],
    ['ACC-144', jobs.usersExportExpiry, () => exports.expireDue],
  ] as const)('%s: %s runs its service method once', async (_id, name, target) => {
    await processor.process(job(name));
    expect(target()).toHaveBeenCalledTimes(1);
  });

  it('MAT-62: a failing sweep throws so BullMQ records and retries it', async () => {
    expiry.sweep.mockRejectedValue(new Error('db down'));
    await expect(processor.process(job(jobs.matchesExpirySweep))).rejects.toThrow('db down');
  });

  it('CHA-27: a failed purge skips the scrub until the retry', async () => {
    retention.purgeClosed.mockRejectedValue(new Error('db down'));
    await expect(processor.process(job(jobs.chatsRetention))).rejects.toThrow('db down');
    expect(retention.scrubUnsent).not.toHaveBeenCalled();
  });

  it('ENG-486: every housekeeping job has exactly one schedule', () => {
    const scheduled = SCHEDULES.filter((s) => s.queue === QUEUES.housekeeping.name).map((s) => s.job);
    expect([...scheduled].sort()).toEqual(Object.values(jobs).sort());
  });

  it('SUB-15: the expiry sweep runs every 15 minutes; SUB-14: the reconciliation every 6 hours', () => {
    const pattern = (name: string) => SCHEDULES.find((s) => s.job === name)?.pattern;
    expect(pattern(jobs.subscriptionsExpirySweep)).toBe('0 */15 * * * *');
    expect(pattern(jobs.subscriptionsReconcile)).toBe('0 0-23/6 * * *');
  });
});
