import { Inject } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey, ModerationActionType, QueueItemType, ReportDecision } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@core/auth/client-meta.decorator';
import { STAFF_ACCESS, type StaffAccess } from '@core/auth/staff-access.port';
import type { ClientMeta } from '@core/auth/session.service';
import { AdminAddBanEntryInput } from './dtos/admin-add-ban-entry.input';
import { AdminAddBanEntryOutput } from './dtos/admin-add-ban-entry.output';
import { AdminBanEntriesInput } from './dtos/admin-ban-entries.input';
import { AdminBanEntriesOutput } from './dtos/admin-ban-entries.output';
import { AdminClaimQueueItemInput } from './dtos/admin-claim-queue-item.input';
import { AdminClaimQueueItemOutput } from './dtos/admin-claim-queue-item.output';
import { AdminDismissFlagInput } from './dtos/admin-dismiss-flag.input';
import { AdminDismissFlagOutput } from './dtos/admin-dismiss-flag.output';
import { AdminFlagQueueInput } from './dtos/admin-flag-queue.input';
import { AdminFlagQueueOutput } from './dtos/admin-flag-queue.output';
import { AdminModerateUserInput } from './dtos/admin-moderate-user.input';
import { AdminModerateUserOutput } from './dtos/admin-moderate-user.output';
import { AdminModerationActionsInput } from './dtos/admin-moderation-actions.input';
import { AdminModerationActionsOutput } from './dtos/admin-moderation-actions.output';
import { AdminModerationQueueCountsOutput } from './dtos/admin-moderation-queue-counts.output';
import { AdminPhotoQueueInput } from './dtos/admin-photo-queue.input';
import { AdminPhotoQueueOutput } from './dtos/admin-photo-queue.output';
import { AdminReleaseQueueItemInput } from './dtos/admin-release-queue-item.input';
import { AdminReleaseQueueItemOutput } from './dtos/admin-release-queue-item.output';
import { AdminRemoveBanEntryInput } from './dtos/admin-remove-ban-entry.input';
import { AdminRemoveBanEntryOutput } from './dtos/admin-remove-ban-entry.output';
import { AdminReportInput } from './dtos/admin-report.input';
import { AdminReportOutput } from './dtos/admin-report.output';
import { AdminReportQueueInput } from './dtos/admin-report-queue.input';
import { AdminReportQueueOutput } from './dtos/admin-report-queue.output';
import { AdminResolveReportInput } from './dtos/admin-resolve-report.input';
import { AdminResolveReportOutput } from './dtos/admin-resolve-report.output';
import { AdminReviewPhotoInput } from './dtos/admin-review-photo.input';
import { AdminReviewPhotoOutput } from './dtos/admin-review-photo.output';
import { BanListService } from './services/ban-list.service';
import { FlagQueueService } from './services/flag-queue.service';
import { ModerationActionsService } from './services/moderation-actions.service';
import { PhotoReviewQueueService } from './services/photo-review-queue.service';
import { QueueClaimsService } from './services/queue-claims.service';
import { ReportQueueService } from './services/report-queue.service';

/** Each sanction needs its own permission on top of the route's (admin.md roles). */
const SANCTION_PERMISSION: Record<ModerationActionType, PermissionKey> = {
  [ModerationActionType.WARN]: PermissionKey.USER_WARN,
  [ModerationActionType.SUSPEND]: PermissionKey.USER_SUSPEND,
  [ModerationActionType.BAN]: PermissionKey.USER_BAN,
  [ModerationActionType.RESTORE]: PermissionKey.USER_RESTORE,
  // The lightest sanction's permission: every moderator who can warn can blank a bio.
  [ModerationActionType.CLEAR_CONTENT]: PermissionKey.USER_WARN,
};

/** MOD-12: claiming an item needs the permission to decide it. */
const CLAIM_PERMISSION: Record<QueueItemType, PermissionKey> = {
  [QueueItemType.PHOTO]: PermissionKey.PHOTO_REVIEW,
  [QueueItemType.REPORT]: PermissionKey.REPORT_RESOLVE,
  [QueueItemType.VERIFICATION]: PermissionKey.PHOTO_REVIEW,
};

/** The moderator side of reports, flags, photos, sanctions and the ban list. */
@Resolver()
export class ModerationResolver {
  constructor(
    private readonly photos: PhotoReviewQueueService,
    private readonly reports: ReportQueueService,
    private readonly actions: ModerationActionsService,
    private readonly banList: BanListService,
    private readonly claims: QueueClaimsService,
    private readonly flags: FlagQueueService,
    @Inject(STAFF_ACCESS) private readonly access: StaffAccess,
  ) {}

  // ---- claims ------------------------------------------------------------

  /** MOD-12: take or refresh a 30-minute claim; `CLAIMED` with the holder when someone else has it. */
  @PoliciesGuard()
  @Mutation(() => AdminClaimQueueItemOutput)
  async adminClaimQueueItem(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminClaimQueueItemInput,
  ): Promise<AdminClaimQueueItemOutput> {
    await this.access.require(user, CLAIM_PERMISSION[input.type], 'adminClaimQueueItem');
    return { claim: await this.claims.claim(user.id, input.type, input.id) };
  }

  @PoliciesGuard()
  @Mutation(() => AdminReleaseQueueItemOutput)
  async adminReleaseQueueItem(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminReleaseQueueItemInput,
  ): Promise<AdminReleaseQueueItemOutput> {
    return { ok: await this.claims.release(user.id, input.type, input.id) };
  }

  // ---- report queue ------------------------------------------------------

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_READ] })
  @Query(() => AdminReportQueueOutput)
  adminReportQueue(@Args('input') input: AdminReportQueueInput): Promise<AdminReportQueueOutput> {
    return this.reports.reportQueue(input.status, input.first, input.after, input.reason);
  }

  /** MOD-92: counts for the admin home; any admin. */
  @PoliciesGuard()
  @Query(() => AdminModerationQueueCountsOutput)
  async adminModerationQueueCounts(
    @CurrentUser() user: StaffPrincipal,
  ): Promise<AdminModerationQueueCountsOutput> {
    return { counts: await this.reports.queueCounts(user.id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_READ] })
  @Query(() => AdminReportOutput)
  async adminReport(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminReportInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminReportOutput> {
    return {
      report: await this.reports.report(
        user.id,
        input.id,
        this.access.can(user, PermissionKey.EVIDENCE_READ),
        meta,
      ),
    };
  }

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_RESOLVE] })
  @Mutation(() => AdminResolveReportOutput)
  async adminResolveReport(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminResolveReportInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminResolveReportOutput> {
    if (input.decision === ReportDecision.ACTION && input.action) {
      await this.access.require(user, SANCTION_PERMISSION[input.action.type], 'adminResolveReport');
    }
    return { report: await this.reports.resolve(user.id, input, meta) };
  }

  // ---- flags -------------------------------------------------------------

  /** MOD-39: unresolved automatic flags, urgent first. */
  @PoliciesGuard({ permissions: [PermissionKey.FLAG_REVIEW] })
  @Query(() => AdminFlagQueueOutput)
  adminFlagQueue(@Args('input') input: AdminFlagQueueInput): Promise<AdminFlagQueueOutput> {
    return this.flags.flagQueue(input.type, input.first, input.after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.FLAG_REVIEW] })
  @Mutation(() => AdminDismissFlagOutput)
  async adminDismissFlag(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminDismissFlagInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminDismissFlagOutput> {
    return { flag: await this.flags.dismiss(user.id, input.id, meta) };
  }

  // ---- photo queue -------------------------------------------------------

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Query(() => AdminPhotoQueueOutput)
  adminPhotoQueue(@Args('input') input: AdminPhotoQueueInput): Promise<AdminPhotoQueueOutput> {
    return this.photos.photoQueue(input.first, input.after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Mutation(() => AdminReviewPhotoOutput)
  async adminReviewPhoto(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminReviewPhotoInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminReviewPhotoOutput> {
    return {
      item: await this.photos.reviewPhoto(user.id, input.reviewId, input.decision, input.reason, meta),
    };
  }

  // ---- sanctions ---------------------------------------------------------

  /** Warn, suspend, ban or restore from the user page; the permission depends on the type. */
  @PoliciesGuard()
  @Mutation(() => AdminModerateUserOutput)
  async adminModerateUser(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminModerateUserInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminModerateUserOutput> {
    await this.access.require(user, SANCTION_PERMISSION[input.type], 'adminModerateUser');
    return { action: await this.actions.act(user.id, input, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => AdminModerationActionsOutput)
  async adminModerationActions(
    @Args('input') input: AdminModerationActionsInput,
  ): Promise<AdminModerationActionsOutput> {
    return { actions: await this.actions.history(input.userId) };
  }

  // ---- ban list ----------------------------------------------------------

  @PoliciesGuard({ permissions: [PermissionKey.BAN_LIST_READ] })
  @Query(() => AdminBanEntriesOutput)
  adminBanEntries(@Args('input') input: AdminBanEntriesInput): Promise<AdminBanEntriesOutput> {
    return this.banList.banEntries(input.first, input.after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.BAN_LIST_WRITE] })
  @Mutation(() => AdminAddBanEntryOutput)
  async adminAddBanEntry(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminAddBanEntryInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminAddBanEntryOutput> {
    return { entry: await this.banList.addBanEntry(user.id, input, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.BAN_LIST_WRITE] })
  @Mutation(() => AdminRemoveBanEntryOutput)
  async adminRemoveBanEntry(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminRemoveBanEntryInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminRemoveBanEntryOutput> {
    return { ok: await this.banList.removeBanEntry(user.id, input, meta) };
  }
}
