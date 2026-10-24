import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import {
  ChatsRetentionHandler,
  FilesCleanupHandler,
  MatchesExpirySweepHandler,
  ModerationClaimSweepHandler,
  ModerationRejectedPurgeHandler,
  ModerationScreeningSweepHandler,
  ModerationSelfiePurgeHandler,
  ModerationSuspensionSweepHandler,
  NotificationsTokenPurgeHandler,
  ProfilesSpotifyRefreshHandler,
  SafetyLikeRatioHandler,
  SafetySentAnywayPurgeHandler,
  SubscriptionsExpirySweepHandler,
  SubscriptionsReconcileHandler,
  SubscriptionsReferralsSettleHandler,
  UsersExportExpiryHandler,
  UsersPurgeSweepHandler,
} from './housekeeping.handlers';

const { jobs } = QUEUES.housekeeping;

/** Worker of the `housekeeping` lane (ENG-485, ENG-486): one sweep at a time, so a slow one never overlaps itself. */
@Processor(QUEUES.housekeeping.name, { concurrency: 1 })
export class HousekeepingProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.housekeeping>>;

  constructor(
    chatsRetention: ChatsRetentionHandler,
    filesCleanup: FilesCleanupHandler,
    matchesExpirySweep: MatchesExpirySweepHandler,
    moderationScreeningSweep: ModerationScreeningSweepHandler,
    moderationRejectedPurge: ModerationRejectedPurgeHandler,
    moderationSuspensionSweep: ModerationSuspensionSweepHandler,
    moderationClaimSweep: ModerationClaimSweepHandler,
    moderationSelfiePurge: ModerationSelfiePurgeHandler,
    notificationsTokenPurge: NotificationsTokenPurgeHandler,
    profilesSpotifyRefresh: ProfilesSpotifyRefreshHandler,
    safetyLikeRatio: SafetyLikeRatioHandler,
    safetySentAnywayPurge: SafetySentAnywayPurgeHandler,
    subscriptionsExpirySweep: SubscriptionsExpirySweepHandler,
    subscriptionsReconcile: SubscriptionsReconcileHandler,
    subscriptionsReferralsSettle: SubscriptionsReferralsSettleHandler,
    usersPurgeSweep: UsersPurgeSweepHandler,
    usersExportExpiry: UsersExportExpiryHandler,
  ) {
    super(QUEUES.housekeeping.name);
    this.handlers = {
      [jobs.chatsRetention]: chatsRetention,
      [jobs.filesCleanup]: filesCleanup,
      [jobs.matchesExpirySweep]: matchesExpirySweep,
      [jobs.moderationScreeningSweep]: moderationScreeningSweep,
      [jobs.moderationRejectedPurge]: moderationRejectedPurge,
      [jobs.moderationSuspensionSweep]: moderationSuspensionSweep,
      [jobs.moderationClaimSweep]: moderationClaimSweep,
      [jobs.moderationSelfiePurge]: moderationSelfiePurge,
      [jobs.notificationsTokenPurge]: notificationsTokenPurge,
      [jobs.profilesSpotifyRefresh]: profilesSpotifyRefresh,
      [jobs.safetyLikeRatio]: safetyLikeRatio,
      [jobs.safetySentAnywayPurge]: safetySentAnywayPurge,
      [jobs.subscriptionsExpirySweep]: subscriptionsExpirySweep,
      [jobs.subscriptionsReconcile]: subscriptionsReconcile,
      [jobs.subscriptionsReferralsSettle]: subscriptionsReferralsSettle,
      [jobs.usersPurgeSweep]: usersPurgeSweep,
      [jobs.usersExportExpiry]: usersExportExpiry,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
