import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import GraphQLJSON from 'graphql-type-json';
import { MemberStatus, SubscriptionTier } from '@repo/core';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { ADMIN_MAX_PAGE_SIZE, ADMIN_USERS_PAGE_SIZE } from '../admin.constants';

@InputType()
export class AdminUsersFilterInput {
  /** Member id, report id, first name (prefix), email or Google/Apple subject (the last two need user:read_private). */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(254)
  query?: string;

  @Field(() => MemberStatus, { nullable: true })
  @IsOptional()
  @IsIn(Object.values(MemberStatus))
  status?: MemberStatus;

  @Field(() => SubscriptionTier, { nullable: true })
  @IsOptional()
  @IsIn(Object.values(SubscriptionTier))
  tier?: SubscriptionTier;

  /** Has an unresolved automatic flag. */
  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  flagged?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  hasOpenReport?: boolean;

  @Field(() => Int, { defaultValue: ADMIN_USERS_PAGE_SIZE })
  @IsInt()
  @Min(1)
  @Max(ADMIN_MAX_PAGE_SIZE)
  first: number = ADMIN_USERS_PAGE_SIZE;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}

@ObjectType()
export class AdminUserListItem {
  @Field()
  id: string;

  /** Masked unless the admin holds user:read_private. Null for a deleted account. */
  @Field(() => String, { nullable: true })
  email: string | null;

  @Field(() => String, { nullable: true })
  firstName: string | null;

  @Field(() => MemberStatus)
  status: MemberStatus;

  @Field()
  deleted: boolean;

  @Field()
  createdAt: Date;

  @Field()
  flagged: boolean;

  @Field()
  hasOpenReport: boolean;
}

@ObjectType()
export class AdminUsersPage {
  @Field(() => [AdminUserListItem])
  data: AdminUserListItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}

@ObjectType()
export class AdminSignInMethod {
  @Field()
  provider: string;

  /** Masked unless the admin holds user:read_private. */
  @Field(() => String, { nullable: true })
  email: string | null;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AdminAccountInfo {
  @Field(() => MemberStatus)
  status: MemberStatus;

  @Field(() => Date, { nullable: true })
  suspendedUntil: Date | null;

  @Field()
  createdAt: Date;

  @Field(() => Date, { nullable: true })
  lastActiveAt: Date | null;

  @Field(() => Date, { nullable: true })
  deletedAt: Date | null;

  @Field(() => Date, { nullable: true })
  purgeAfter: Date | null;

  /** Masked unless the admin holds user:read_private. */
  @Field(() => String, { nullable: true })
  email: string | null;

  @Field(() => [AdminSignInMethod])
  signInMethods: AdminSignInMethod[];
}

@ObjectType()
export class AdminProfileInfo {
  @Field(() => String, { nullable: true })
  firstName: string | null;

  @Field(() => Int, { nullable: true })
  age: number | null;

  /** user:read_private only. */
  @Field(() => String, { nullable: true })
  birthday: string | null;

  @Field(() => String, { nullable: true })
  gender: string | null;

  @Field(() => String, { nullable: true })
  locale: string | null;

  @Field(() => String, { nullable: true })
  bio: string | null;

  @Field(() => String, { nullable: true })
  jobTitle: string | null;

  @Field(() => [String])
  interests: string[];
}

@ObjectType()
export class AdminPhotoInfo {
  @Field()
  id: string;

  @Field(() => Int)
  position: number;

  @Field()
  moderationStatus: string;

  @Field(() => String, { nullable: true })
  rejectionReason: string | null;

  @Field(() => Date, { nullable: true })
  moderatedAt: Date | null;

  /** Screening labels with confidence, as stored by the screening step. */
  @Field(() => GraphQLJSON, { nullable: true })
  screeningLabels: unknown;

  /** Status of the newest screening: SCREENING | NEEDS_REVIEW | APPROVED | REJECTED. */
  @Field(() => String, { nullable: true })
  screeningStatus: string | null;

  /** Short-lived signed URL; null for a removed photo or when signing failed. */
  @Field(() => String, { nullable: true })
  url: string | null;

  @Field(() => Date, { nullable: true })
  deletedAt: Date | null;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AdminDiscoverySummary {
  @Field(() => Int)
  maxDistanceKm: number;

  @Field(() => Int)
  ageMin: number;

  @Field(() => Int)
  ageMax: number;

  @Field(() => [String])
  interestedIn: string[];

  @Field()
  paused: boolean;
}

@ObjectType()
export class AdminSubscriptionInfo {
  @Field(() => SubscriptionTier)
  tier: SubscriptionTier;

  @Field(() => Date, { nullable: true })
  expiresAt: Date | null;

  @Field(() => String, { nullable: true })
  status: string | null;
}

@ObjectType()
export class AdminReportInfo {
  @Field()
  id: string;

  /** The other party's member id. */
  @Field()
  otherUserId: string;

  /** The other party's first name, null when unknown or erased. */
  @Field(() => String, { nullable: true })
  otherFirstName: string | null;

  @Field(() => [String])
  reasons: string[];

  @Field()
  status: string;

  @Field(() => String, { nullable: true })
  resolution: string | null;

  @Field()
  createdAt: Date;

  @Field(() => Date, { nullable: true })
  resolvedAt: Date | null;
}

@ObjectType()
export class AdminFlagInfo {
  @Field()
  id: string;

  @Field()
  type: string;

  @Field()
  priority: string;

  @Field(() => String, { nullable: true })
  resolution: string | null;

  @Field()
  createdAt: Date;

  @Field(() => Date, { nullable: true })
  resolvedAt: Date | null;
}

@ObjectType()
export class AdminActivityCounts {
  @Field(() => Int)
  swipes: number;

  @Field(() => Int)
  likes: number;

  @Field(() => Int)
  matches: number;

  @Field(() => Int)
  messagesSent: number;

  @Field(() => Int)
  reportsReceived: number;

  @Field(() => Int)
  reportsMade: number;

  @Field(() => Int)
  blocksMade: number;

  @Field(() => Int)
  blocksReceived: number;
}

@ObjectType()
export class AdminSessionInfo {
  @Field()
  id: string;

  @Field(() => String, { nullable: true })
  deviceName: string | null;

  @Field()
  platform: string;

  @Field(() => String, { nullable: true })
  appVersion: string | null;

  @Field(() => String, { nullable: true })
  ip: string | null;

  @Field()
  lastUsedAt: Date;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AdminSanction {
  @Field()
  id: string;

  /** WARN | SUSPEND | BAN | RESTORE */
  @Field()
  type: string;

  @Field()
  reason: string;

  @Field()
  note: string;

  @Field(() => Date, { nullable: true })
  expiresAt: Date | null;

  @Field(() => String, { nullable: true })
  actorId: string | null;

  @Field(() => String, { nullable: true })
  reportId: string | null;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AdminModerationEvent {
  @Field()
  id: string;

  @Field()
  action: string;

  @Field()
  entityType: string;

  @Field(() => String, { nullable: true })
  entityId: string | null;

  /** The admin who did it. */
  @Field(() => String, { nullable: true })
  actorId: string | null;

  @Field(() => String, { nullable: true })
  actorEmail: string | null;

  @Field(() => GraphQLJSON, { nullable: true })
  before: unknown;

  @Field(() => GraphQLJSON, { nullable: true })
  after: unknown;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AdminUserDetail {
  @Field()
  id: string;

  @Field(() => AdminAccountInfo)
  account: AdminAccountInfo;

  @Field(() => AdminProfileInfo)
  profile: AdminProfileInfo;

  @Field(() => [AdminPhotoInfo])
  photos: AdminPhotoInfo[];

  @Field(() => AdminDiscoverySummary, { nullable: true })
  discovery: AdminDiscoverySummary | null;

  @Field(() => AdminSubscriptionInfo)
  subscription: AdminSubscriptionInfo;

  @Field(() => AdminActivityCounts)
  counts: AdminActivityCounts;

  @Field(() => [AdminReportInfo])
  reportsReceived: AdminReportInfo[];

  @Field(() => [AdminReportInfo])
  reportsMade: AdminReportInfo[];

  @Field(() => [AdminFlagInfo])
  flags: AdminFlagInfo[];

  /** Warnings, suspensions, bans and restores, newest first. */
  @Field(() => [AdminSanction])
  sanctions: AdminSanction[];

  /** True when the member's email or sign-in subject is on the ban list. */
  @Field()
  onBanList: boolean;

  /** Admin actions on this member, newest first (MOD-28). */
  @Field(() => [AdminModerationEvent])
  moderationHistory: AdminModerationEvent[];

  /** Active sessions and devices. Empty unless the admin holds user:read_private. */
  @Field(() => [AdminSessionInfo])
  sessions: AdminSessionInfo[];
}
