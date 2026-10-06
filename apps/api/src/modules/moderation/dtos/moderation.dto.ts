import { Field, Float, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import GraphQLJSON from 'graphql-type-json';
import { createCursorOutput } from '@modules/@shared/dtos/cursor-output.factory';
import {
  ReportContext,
  ReportReason,
  ReportResolution,
  ReportStatus,
  SafetyPriority,
  UserFlagType,
} from '../../safety/safety.constants';
import {
  BanEntryKind,
  ClearableField,
  DismissReason,
  ModerationActionType,
  MODERATION_RULES,
  PhotoDecision,
  PhotoReviewKind,
  PhotoReviewStatus,
  QueueItemType,
  ReportDecision,
} from '../moderation.constants';

// ---- claims ---------------------------------------------------------------

/** MOD-12: "being reviewed by {moderatorName}" until `expiresAt`. */
@ObjectType()
export class QueueClaim {
  @Field(() => QueueItemType) itemType: QueueItemType;
  @Field(() => ID) itemId: string;
  @Field(() => ID) moderatorId: string;
  @Field(() => String) moderatorName: string;
  @Field(() => Date) claimedAt: Date;
  @Field(() => Date) expiresAt: Date;
}

// ---- photos ---------------------------------------------------------------

@ObjectType()
export class PhotoLabel {
  @Field(() => String) name: string;
  /** Empty for a top-level label. */
  @Field(() => String) parent: string;
  @Field(() => Float) confidence: number;
}

/** MOD-14: the image, labels with confidence, and the owner's history. */
@ObjectType()
export class PhotoQueueItem {
  @Field(() => ID) id: string;
  @Field(() => PhotoReviewKind) kind: PhotoReviewKind;
  @Field(() => PhotoReviewStatus) status: PhotoReviewStatus;
  @Field(() => SafetyPriority) priority: SafetyPriority;
  @Field(() => ID, { nullable: true }) photoId: string | null;
  @Field(() => ID, { nullable: true }) messageId: string | null;
  /** MOD-71: set for kind `VIDEO`; `imageUrl` is then the clip. */
  @Field(() => ID, { nullable: true }) videoId: string | null;
  @Field(() => ID) userId: string;
  @Field(() => String) provider: string;
  @Field(() => [PhotoLabel]) labels: PhotoLabel[];
  @Field(() => Float, { nullable: true }) topConfidence: number | null;
  /** Label that sent it here, `screening_failed`, `no_face`, `reupload_of_rejected`, or the moderator's reason key. */
  @Field(() => String, { nullable: true }) reason: string | null;
  /** MOD-5: faces found on a main profile photo; null when not checked. */
  @Field(() => Int, { nullable: true }) faceCount: number | null;
  /** Short-lived signed URL. */
  @Field(() => String) imageUrl: string;
  /** The owner's rejected photos so far (MOD-14 history). */
  @Field(() => Int) ownerRejections: number;
  @Field(() => ID, { nullable: true }) reviewedBy: string | null;
  @Field(() => Date, { nullable: true }) reviewedAt: Date | null;
  @Field(() => Date) createdAt: Date;
  /** Live claim by a moderator (MOD-12), null when free. */
  @Field(() => QueueClaim, { nullable: true }) claim: QueueClaim | null;
}

export const PhotoQueuePage = createCursorOutput(PhotoQueueItem, 'PhotoQueuePage');
export type PhotoQueuePage = InstanceType<typeof PhotoQueuePage>;

@InputType()
export class ReviewPhotoInput {
  @Field(() => ID) @IsUUID() reviewId: string;
  @Field(() => PhotoDecision) @IsEnum(PhotoDecision) decision: PhotoDecision;
  /** Required for `REJECT`: a reason key, e.g. `nudity`. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(MODERATION_RULES.reasonMax)
  reason?: string;
}

// ---- actions --------------------------------------------------------------

@ObjectType('ModerationAction')
export class ModerationActionModel {
  @Field(() => ID) id: string;
  @Field(() => ID) userId: string;
  @Field(() => ModerationActionType) type: ModerationActionType;
  /** `CLEAR_CONTENT` only. */
  @Field(() => ClearableField, { nullable: true }) field: ClearableField | null;
  @Field(() => String) reason: string;
  @Field(() => String) note: string;
  @Field(() => Date, { nullable: true }) expiresAt: Date | null;
  @Field(() => ID, { nullable: true }) actorId: string | null;
  @Field(() => ID, { nullable: true }) reportId: string | null;
  @Field(() => Date, { nullable: true }) acknowledgedAt: Date | null;
  @Field(() => Date) createdAt: Date;
}

/** A sanction chosen with a report decision, or on its own from the user page. */
@InputType()
export class SanctionInput {
  @Field(() => ModerationActionType) @IsEnum(ModerationActionType) type: ModerationActionType;
  /** Reason key (MOD-16), e.g. `harassment`, `underage` (MOD-18). */
  @Field(() => String) @IsString() @MinLength(1) @MaxLength(MODERATION_RULES.reasonMax) reason: string;
  /** `SUSPEND` only: 1–90 days. */
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(MODERATION_RULES.suspendDaysMin)
  @Max(MODERATION_RULES.suspendDaysMax)
  days?: number;
  /** `CLEAR_CONTENT` only: the profile field to blank. */
  @Field(() => ClearableField, { nullable: true })
  @IsOptional()
  @IsEnum(ClearableField)
  field?: ClearableField;
}

@InputType()
export class ModerateUserInput extends SanctionInput {
  @Field(() => ID) @IsUUID() userId: string;
  /** MOD-16: at least 10 characters, never shown to the member. */
  @Field(() => String) @IsString() @MinLength(MODERATION_RULES.noteMin) @MaxLength(MODERATION_RULES.noteMax) note: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() reportId?: string;
}

/** Member-facing: a generic warning or content-removed notice, never the moderator's note (MOD-16). */
@ObjectType()
export class ModerationNotice {
  @Field(() => ID) id: string;
  @Field(() => ModerationActionType) type: ModerationActionType;
  /** `CLEAR_CONTENT`: which field was blanked, so the app can point at it. */
  @Field(() => ClearableField, { nullable: true }) field: ClearableField | null;
  @Field(() => Date) createdAt: Date;
}

// ---- reports --------------------------------------------------------------

@ObjectType()
export class ReportQueueItem {
  @Field(() => ID) id: string;
  @Field(() => ID) reporterId: string;
  @Field(() => ID) reportedId: string;
  @Field(() => [ReportReason]) reasons: ReportReason[];
  @Field(() => String, { nullable: true }) details: string | null;
  @Field(() => ReportContext) context: ReportContext;
  @Field(() => ID, { nullable: true }) conversationId: string | null;
  @Field(() => ReportStatus) status: ReportStatus;
  @Field(() => SafetyPriority) priority: SafetyPriority;
  @Field(() => Boolean) lowTrust: boolean;
  @Field(() => ReportResolution, { nullable: true }) resolution: ReportResolution | null;
  @Field(() => ID, { nullable: true }) resolvedBy: string | null;
  @Field(() => Date, { nullable: true }) resolvedAt: Date | null;
  @Field(() => Date) createdAt: Date;
  /** Target currently auto-hidden (SAF-20). */
  @Field(() => Boolean) targetAutoHidden: boolean;
  /** Open reports against the target, this one included. */
  @Field(() => Int) targetOpenReports: number;
  @Field(() => String) targetStatus: string;
  @Field(() => String, { nullable: true }) targetFirstName: string | null;
  /** Live claim by a moderator (MOD-12), null when free. */
  @Field(() => QueueClaim, { nullable: true }) claim: QueueClaim | null;
}

export const ReportQueuePage = createCursorOutput(ReportQueueItem, 'ReportQueuePage');
export type ReportQueuePage = InstanceType<typeof ReportQueuePage>;

@ObjectType()
export class EvidencePhoto {
  @Field(() => ID, { nullable: true }) photoId: string | null;
  /** Signed URL of the copy under `evidence/` (or of the original when the copy failed). */
  @Field(() => String) url: string;
}

@ObjectType()
export class ReportEvidenceView {
  @Field(() => ID) id: string;
  @Field(() => GraphQLJSON, { nullable: true }) profileSnapshot: unknown;
  /** Null without `evidence:read`. */
  @Field(() => GraphQLJSON, { nullable: true }) chatSnapshot: unknown;
  @Field(() => [EvidencePhoto]) photos: EvidencePhoto[];
  @Field(() => [EvidencePhoto]) chatPhotos: EvidencePhoto[];
  /** CHA-82: voice notes in the transcript, `photoId` is the message id. */
  @Field(() => [EvidencePhoto]) chatVoices: EvidencePhoto[];
  @Field(() => Date) createdAt: Date;
}

/** MOD-14: everything a moderator needs for one report. */
@ObjectType()
export class ReportDetail extends ReportQueueItem {
  @Field(() => String, { nullable: true }) reporterFirstName: string | null;
  @Field(() => [ReportEvidenceView]) evidence: ReportEvidenceView[];
  /** The target's earlier and other reports, newest first. */
  @Field(() => [ReportQueueItem]) targetReports: ReportQueueItem[];
  /** The target's sanctions, newest first. */
  @Field(() => [ModerationActionModel]) targetActions: ModerationActionModel[];
}

@InputType()
export class ResolveReportInput {
  @Field(() => ID) @IsUUID() reportId: string;
  @Field(() => ReportDecision) @IsEnum(ReportDecision) decision: ReportDecision;
  /** `DISMISS` only; default `NO_ACTION`. `NOT_A_VIOLATION` lowers the reporter's trust (SAF-17). */
  @Field(() => DismissReason, { nullable: true }) @IsOptional() @IsEnum(DismissReason) dismissReason?: DismissReason;
  /** Required for `ACTION`. */
  @Field(() => SanctionInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => SanctionInput)
  action?: SanctionInput;
  @Field(() => String) @IsString() @MinLength(MODERATION_RULES.noteMin) @MaxLength(MODERATION_RULES.noteMax) note: string;
}

// ---- queue counts ---------------------------------------------------------

@ObjectType()
export class ReportStatusCount {
  @Field(() => ReportStatus) status: ReportStatus;
  @Field(() => Int) count: number;
}

/** MOD-38: the admin home and the report queue's status tabs. */
@ObjectType()
export class ModerationQueueCounts {
  @Field(() => [ReportStatusCount]) reportsByStatus: ReportStatusCount[];
  /** Members with an open auto-hide flag (SAF-20). */
  @Field(() => Int) autoHidden: number;
  /** `NEEDS_REVIEW` screenings. */
  @Field(() => Int) pendingPhotos: number;
  @Field(() => Date, { nullable: true }) oldestOpenReportAt: Date | null;
  @Field(() => Date, { nullable: true }) oldestPendingPhotoAt: Date | null;
  /** Live claims held by the caller. */
  @Field(() => Int) myClaims: number;
  /** Unresolved flags of every type (MOD-39). */
  @Field(() => Int) openFlags: number;
  /** `PENDING` selfie verifications (MOD-64). */
  @Field(() => Int) pendingVerifications: number;
  @Field(() => Date, { nullable: true }) oldestPendingVerificationAt: Date | null;
  /** `PENDING` ban and suspension appeals (MOD-84). */
  @Field(() => Int) pendingAppeals: number;
}

// ---- flags ----------------------------------------------------------------

/** MOD-39: an unresolved automatic flag with its member. */
@ObjectType()
export class FlagQueueItem {
  @Field(() => ID) id: string;
  @Field(() => ID) userId: string;
  @Field(() => String, { nullable: true }) userName: string | null;
  /** Member status (MemberStatus). */
  @Field(() => String, { nullable: true }) userStatus: string | null;
  @Field(() => UserFlagType) type: UserFlagType;
  @Field(() => SafetyPriority) priority: SafetyPriority;
  /** What tripped it, e.g. `{ cap }`, `{ conversationId }`, `{ count }`. */
  @Field(() => GraphQLJSON, { nullable: true }) details: unknown;
  @Field(() => String, { nullable: true }) resolution: string | null;
  @Field(() => Date) createdAt: Date;
  @Field(() => Date, { nullable: true }) resolvedAt: Date | null;
}

export const FlagQueuePage = createCursorOutput(FlagQueueItem, 'FlagQueuePage');
export type FlagQueuePage = InstanceType<typeof FlagQueuePage>;

// ---- ban list -------------------------------------------------------------

/** MOD-21: the hash prefix only; the list cannot be reversed into an email. */
@ObjectType('BanEntry')
export class BanEntryModel {
  @Field(() => ID) id: string;
  @Field(() => BanEntryKind) kind: BanEntryKind;
  @Field(() => String) hashPrefix: string;
  @Field(() => String) reason: string;
  @Field(() => ID, { nullable: true }) userId: string | null;
  @Field(() => ID, { nullable: true }) actorId: string | null;
  @Field(() => ID, { nullable: true }) actionId: string | null;
  @Field(() => Date) createdAt: Date;
}

export const BanEntryPage = createCursorOutput(BanEntryModel, 'BanEntryPage');
export type BanEntryPage = InstanceType<typeof BanEntryPage>;

/** MOD-23: the raw value is hashed and never stored. */
@InputType()
export class AddBanEntryInput {
  @Field(() => BanEntryKind) @IsEnum(BanEntryKind) kind: BanEntryKind;
  @Field(() => String) @IsString() @MinLength(3) @MaxLength(320) value: string;
  @Field(() => String) @IsString() @MinLength(1) @MaxLength(MODERATION_RULES.reasonMax) reason: string;
  @Field(() => String) @IsString() @MinLength(MODERATION_RULES.noteMin) @MaxLength(MODERATION_RULES.noteMax) note: string;
}

@InputType()
export class RemoveBanEntryInput {
  @Field(() => ID) @IsUUID() id: string;
  @Field(() => String) @IsString() @MinLength(MODERATION_RULES.noteMin) @MaxLength(MODERATION_RULES.noteMax) note: string;
}
