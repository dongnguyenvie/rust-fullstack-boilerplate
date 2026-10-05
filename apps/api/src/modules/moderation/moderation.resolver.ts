import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ModerationErrorCode, PermissionKey, Privilege } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import { MemberGuard, type MemberPrincipal } from '../auth/guards/member-auth.guard';
import type { ClientMeta } from '../auth/services/session.service';
import { ReportReason, ReportStatus, UserFlagType } from '../safety/safety.constants';
import {
  AddBanEntryInput,
  BanEntryOutput,
  BanEntryPage,
  FlagQueueItem,
  FlagQueuePage,
  ModerateUserInput,
  ModerationActionOutput,
  ModerationNotice,
  ModerationQueueCounts,
  PhotoQueueItem,
  PhotoQueuePage,
  QueueClaim,
  RemoveBanEntryInput,
  ReportDetail,
  ReportQueueItem,
  ReportQueuePage,
  ResolveReportInput,
  ReviewPhotoInput,
} from './dtos/moderation.dto';
import { ModerationActionType, QueueItemType, ReportDecision } from './moderation.constants';
import { ModerationError } from './moderation.errors';
import { FlagQueueService } from './services/flag-queue.service';
import { ModerationActionsService } from './services/moderation-actions.service';
import { PhotoScreeningService } from './services/photo-screening.service';
import { QueueClaimsService } from './services/queue-claims.service';
import { ReportQueueService } from './services/report-queue.service';

/** Set by `PermissionsGuard` on the request user. */
interface StaffPrincipal {
  id: string;
  privileges?: number[];
  permissions?: string[];
}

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

function has(user: StaffPrincipal, key: PermissionKey): boolean {
  return !!user.privileges?.includes(Privilege.SUPER_ADMIN) || !!user.permissions?.includes(key);
}

function demand(user: StaffPrincipal, key: PermissionKey): void {
  if (!has(user, key)) throw new ModerationError(ModerationErrorCode.PERMISSION_REQUIRED);
}

@Resolver()
export class ModerationResolver {
  constructor(
    private readonly photos: PhotoScreeningService,
    private readonly reports: ReportQueueService,
    private readonly actions: ModerationActionsService,
    private readonly claims: QueueClaimsService,
    private readonly flags: FlagQueueService,
  ) {}

  // ---- claims ------------------------------------------------------------

  /** MOD-12: take or refresh a 30-minute claim; `CLAIMED` with the holder when someone else has it. */
  @PoliciesGuard()
  @Mutation(() => QueueClaim)
  claimQueueItem(
    @CurrentUser() user: StaffPrincipal,
    @Args('type', { type: () => QueueItemType }) type: QueueItemType,
    @Args('id', { type: () => ID }) id: string,
  ) {
    demand(user, CLAIM_PERMISSION[type]);
    return this.claims.claim(user.id, type, id);
  }

  @PoliciesGuard()
  @Mutation(() => Boolean)
  releaseQueueItem(
    @CurrentUser() user: StaffPrincipal,
    @Args('type', { type: () => QueueItemType }) type: QueueItemType,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.claims.release(user.id, type, id);
  }

  // ---- report queue ------------------------------------------------------

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_READ] })
  @Query(() => ReportQueuePage)
  reportQueue(
    @Args('status', { type: () => ReportStatus, nullable: true }) status: ReportStatus | null,
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
    @Args('reason', { type: () => ReportReason, nullable: true }) reason: ReportReason | null,
  ) {
    return this.reports.reportQueue(status, first ?? undefined, after, reason);
  }

  /** MOD-38: counts for the admin home; any admin. */
  @PoliciesGuard()
  @Query(() => ModerationQueueCounts)
  moderationQueueCounts(@CurrentUser() user: StaffPrincipal) {
    return this.reports.queueCounts(user.id);
  }

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_READ] })
  @Query(() => ReportDetail)
  report(
    @CurrentUser() user: StaffPrincipal,
    @Args('id', { type: () => ID }) id: string,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.reports.report(user.id, id, has(user, PermissionKey.EVIDENCE_READ), meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_RESOLVE] })
  @Mutation(() => ReportQueueItem)
  resolveReport(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: ResolveReportInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    if (input.decision === ReportDecision.ACTION && input.action) demand(user, SANCTION_PERMISSION[input.action.type]);
    return this.reports.resolve(user.id, input, meta);
  }

  // ---- flags -------------------------------------------------------------

  /** MOD-39: unresolved automatic flags, urgent first. */
  @PoliciesGuard({ permissions: [PermissionKey.FLAG_REVIEW] })
  @Query(() => FlagQueuePage)
  flagQueue(
    @Args('type', { type: () => UserFlagType, nullable: true }) type: UserFlagType | null,
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
  ) {
    return this.flags.flagQueue(type, first ?? undefined, after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.FLAG_REVIEW] })
  @Mutation(() => FlagQueueItem)
  dismissFlag(
    @CurrentUser() user: StaffPrincipal,
    @Args('id', { type: () => ID }) id: string,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.flags.dismiss(user.id, id, meta);
  }

  // ---- photo queue -------------------------------------------------------

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Query(() => PhotoQueuePage)
  photoQueue(
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
  ) {
    return this.photos.photoQueue(first ?? undefined, after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Mutation(() => PhotoQueueItem)
  reviewPhoto(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: ReviewPhotoInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.photos.reviewPhoto(user.id, input.reviewId, input.decision, input.reason, meta);
  }

  // ---- sanctions ---------------------------------------------------------

  /** Warn, suspend, ban or restore from the user page; the permission depends on the type. */
  @PoliciesGuard()
  @Mutation(() => ModerationActionOutput)
  moderateUser(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: ModerateUserInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    demand(user, SANCTION_PERMISSION[input.type]);
    return this.actions.act(user.id, input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => [ModerationActionOutput])
  moderationActions(@Args('userId', { type: () => ID }) userId: string) {
    return this.actions.history(userId);
  }

  // ---- ban list ----------------------------------------------------------

  @PoliciesGuard({ permissions: [PermissionKey.BAN_LIST_READ] })
  @Query(() => BanEntryPage)
  banList(
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
  ) {
    return this.actions.banEntries(first ?? undefined, after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.BAN_LIST_WRITE] })
  @Mutation(() => BanEntryOutput)
  addBanEntry(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AddBanEntryInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.actions.addBanEntry(user.id, input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.BAN_LIST_WRITE] })
  @Mutation(() => Boolean)
  removeBanEntry(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: RemoveBanEntryInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.actions.removeBanEntry(user.id, input, meta);
  }

  // ---- member side -------------------------------------------------------

  /** Warnings to show once on next open, with the Community Guidelines link. */
  @MemberGuard()
  @Query(() => [ModerationNotice])
  myModerationNotices(@CurrentUser() user: MemberPrincipal) {
    return this.actions.notices(user.id);
  }

  @MemberGuard()
  @Mutation(() => Boolean)
  acknowledgeModerationNotice(@CurrentUser() user: MemberPrincipal, @Args('id', { type: () => ID }) id: string) {
    return this.actions.acknowledge(user.id, id);
  }
}
