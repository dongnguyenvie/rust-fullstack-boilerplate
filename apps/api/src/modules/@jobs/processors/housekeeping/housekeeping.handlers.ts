import { Injectable, Logger } from '@nestjs/common';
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
import type { JobHandler } from '../job-handler';

/**
 * ENG-486: one handler per scheduled sweep of the `housekeeping` lane. Each runs one bounded
 * service method; a failure throws, so the job is retried and logged by the lane.
 */

/** CHA-27: conversations closed more than 180 days ago; CHA-93: old unsent content. */
@Injectable()
export class ChatsRetentionHandler implements JobHandler {
  private readonly logger = new Logger(ChatsRetentionHandler.name);

  constructor(private readonly retention: ChatRetentionService) {}

  async handle(): Promise<void> {
    const purged = await this.retention.purgeClosed();
    if (purged) this.logger.log(`Purged ${purged} closed conversations.`);
    const scrubbed = await this.retention.scrubUnsent();
    if (scrubbed) this.logger.log(`Scrubbed ${scrubbed} unsent messages.`);
  }
}

@Injectable()
export class FilesCleanupHandler implements JobHandler {
  constructor(private readonly files: FilesService) {}

  handle(): Promise<unknown> {
    return this.files.cleanupOrphans();
  }
}

/** MAT-62: backstop for expiry jobs that were lost. */
@Injectable()
export class MatchesExpirySweepHandler implements JobHandler {
  private readonly logger = new Logger(MatchesExpirySweepHandler.name);

  constructor(private readonly expiry: MatchExpiryService) {}

  async handle(): Promise<number> {
    const ended = await this.expiry.sweep();
    if (ended) this.logger.log(`Expired ${ended} matches in the sweep.`);
    return ended;
  }
}

/** MOD-3: re-adds screenings whose job was lost and screens pending photos with no review row. */
@Injectable()
export class ModerationScreeningSweepHandler implements JobHandler {
  constructor(private readonly screening: PhotoScreeningIntakeService) {}

  handle(): Promise<void> {
    return this.screening.sweepStuck();
  }
}

/** 30 days after a rejection the held copy is deleted. */
@Injectable()
export class ModerationRejectedPurgeHandler implements JobHandler {
  constructor(private readonly rejectedPhotos: RejectedPhotosService) {}

  handle(): Promise<void> {
    return this.rejectedPhotos.purgeRejected();
  }
}

/** Backstop for lost suspension expiry jobs. */
@Injectable()
export class ModerationSuspensionSweepHandler implements JobHandler {
  constructor(private readonly suspensions: SuspensionExpiryService) {}

  handle(): Promise<void> {
    return this.suspensions.sweepExpiredSuspensions();
  }
}

/** Expired claims are already free; this only keeps the table small. */
@Injectable()
export class ModerationClaimSweepHandler implements JobHandler {
  constructor(private readonly claims: QueueClaimsService) {}

  handle(): Promise<void> {
    return this.claims.sweepExpired();
  }
}

/** MOD-67: selfies 30 days after the decision and stale started requests. */
@Injectable()
export class ModerationSelfiePurgeHandler implements JobHandler {
  constructor(private readonly verification: VerificationService) {}

  handle(): Promise<void> {
    return this.verification.purgeSelfies();
  }
}

/** NTF-10: tokens not seen for 90 days. */
@Injectable()
export class NotificationsTokenPurgeHandler implements JobHandler {
  private readonly logger = new Logger(NotificationsTokenPurgeHandler.name);

  constructor(private readonly notifications: NotificationsService) {}

  async handle(): Promise<number> {
    const purged = await this.notifications.purgeStaleTokens();
    if (purged) this.logger.log(`Purged ${purged} stale push tokens.`);
    return purged;
  }
}

/** PRO-163: re-reads top artists of accounts not refreshed for 7 days. */
@Injectable()
export class ProfilesSpotifyRefreshHandler implements JobHandler {
  constructor(private readonly spotify: SpotifyService) {}

  handle(): Promise<unknown> {
    return this.spotify.refreshStale();
  }
}

/** SAF-26: nightly pass over everyone who swiped in the last 24 h. */
@Injectable()
export class SafetyLikeRatioHandler implements JobHandler {
  constructor(private readonly flags: SafetyFlagsService) {}

  handle(): Promise<void> {
    return this.flags.nightlyLikeRatio();
  }
}

/** CHA-65: "Send anyway" rows are kept 90 days. */
@Injectable()
export class SafetySentAnywayPurgeHandler implements JobHandler {
  constructor(private readonly flags: SafetyFlagsService) {}

  handle(): Promise<void> {
    return this.flags.purgeOldSentAnyway();
  }
}

/** SUB-15: ends entitlements past their end. Reads already ignore them; this updates status and emits the events. */
@Injectable()
export class SubscriptionsExpirySweepHandler implements JobHandler {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  handle(): Promise<unknown> {
    return this.subscriptions.sweepExpired();
  }
}

/** SUB-14: every active subscription is re-read from App Store and Google Play. */
@Injectable()
export class SubscriptionsReconcileHandler implements JobHandler {
  constructor(private readonly reconcile: SubscriptionsReconcileService) {}

  handle(): Promise<unknown> {
    return this.reconcile.reconcileAll();
  }
}

/** SUB-33: settles invites whose invitee has stayed active long enough. */
@Injectable()
export class SubscriptionsReferralsSettleHandler implements JobHandler {
  constructor(private readonly referrals: ReferralsService) {}

  handle(): Promise<unknown> {
    return this.referrals.settleDue();
  }
}

/** ACC-108: safety net for purge jobs lost from Redis. */
@Injectable()
export class UsersPurgeSweepHandler implements JobHandler {
  private readonly logger = new Logger(UsersPurgeSweepHandler.name);

  constructor(private readonly deletion: AccountDeletionService) {}

  async handle(): Promise<number> {
    const requeued = await this.deletion.requeueOverduePurges();
    if (requeued) this.logger.warn(`account_purge_requeued count=${requeued}`);
    return requeued;
  }
}

/** ACC-144: deletes export files past their 7 days. */
@Injectable()
export class UsersExportExpiryHandler implements JobHandler {
  constructor(private readonly exports: DataExportService) {}

  handle(): Promise<unknown> {
    return this.exports.expireDue();
  }
}

/** Every handler of the lane, for `ProcessorsModule`. */
export const HOUSEKEEPING_HANDLERS = [
  ChatsRetentionHandler,
  FilesCleanupHandler,
  MatchesExpirySweepHandler,
  ModerationScreeningSweepHandler,
  ModerationRejectedPurgeHandler,
  ModerationSuspensionSweepHandler,
  ModerationClaimSweepHandler,
  ModerationSelfiePurgeHandler,
  NotificationsTokenPurgeHandler,
  ProfilesSpotifyRefreshHandler,
  SafetyLikeRatioHandler,
  SafetySentAnywayPurgeHandler,
  SubscriptionsExpirySweepHandler,
  SubscriptionsReconcileHandler,
  SubscriptionsReferralsSettleHandler,
  UsersPurgeSweepHandler,
  UsersExportExpiryHandler,
];
