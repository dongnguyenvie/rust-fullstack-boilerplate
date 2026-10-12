/* eslint-disable */
import type { AuthProvider } from '@repo/core';
import type { ConsumableKind } from '@repo/core';
import type { DevicePlatform } from '@repo/core';
import type { Diet } from '@repo/core';
import type { Drinking } from '@repo/core';
import type { EntitlementSource } from '@repo/core';
import type { EntitlementStatus } from '@repo/core';
import type { FacebookTokenKind } from '@repo/core';
import type { FileFeatureType } from '@repo/core';
import type { FileStatus } from '@repo/core';
import type { Gender } from '@repo/core';
import type { LegalDocumentType } from '@repo/core';
import type { LookingFor } from '@repo/core';
import type { MemberStatus } from '@repo/core';
import type { OnboardingStep } from '@repo/core';
import type { Pets } from '@repo/core';
import type { PhotoModerationStatus } from '@repo/core';
import type { Religion } from '@repo/core';
import type { Smoking } from '@repo/core';
import type { SubscriptionStore } from '@repo/core';
import type { SubscriptionTier } from '@repo/core';
import type { SwipeAction } from '@repo/core';
import type { Workout } from '@repo/core';
import type { Zodiac } from '@repo/core';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** Calendar day YYYY-MM-DD, without time or timezone. */
  CalendarDate: { input: string; output: string; }
  /** Absolute instant. Input requires Z or an explicit offset; output is ISO 8601 UTC. */
  DateTime: { input: string; output: string; }
  /** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSON: { input: any; output: any; }
};

export type AcceptConsentInput = {
  privacyVersion: Scalars['String']['input'];
  termsVersion: Scalars['String']['input'];
};

export type AcceptConsentOutput = {
  __typename?: 'AcceptConsentOutput';
  ok: Scalars['Boolean']['output'];
};

export type AccountDeletion = {
  __typename?: 'AccountDeletion';
  deletedAt: Scalars['DateTime']['output'];
  purgeAt: Scalars['DateTime']['output'];
};

export type AcknowledgeModerationNoticeInput = {
  id: Scalars['ID']['input'];
};

export type AcknowledgeModerationNoticeOutput = {
  __typename?: 'AcknowledgeModerationNoticeOutput';
  ok: Scalars['Boolean']['output'];
};

export type ActivateBoostOutput = {
  __typename?: 'ActivateBoostOutput';
  boost: BoostStatus;
};

export type ActiveCallOutput = {
  __typename?: 'ActiveCallOutput';
  call?: Maybe<Call>;
};

export type AdminAccount = {
  __typename?: 'AdminAccount';
  createdAt: Scalars['DateTime']['output'];
  email: Scalars['String']['output'];
  id: Scalars['String']['output'];
  lastSignInAt?: Maybe<Scalars['DateTime']['output']>;
  lockedUntil?: Maybe<Scalars['DateTime']['output']>;
  mustChangePassword: Scalars['Boolean']['output'];
  role: RoleName;
  status: AdminStatus;
  totpEnabled: Scalars['Boolean']['output'];
};

export type AdminAccountInfo = {
  __typename?: 'AdminAccountInfo';
  createdAt: Scalars['DateTime']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  email?: Maybe<Scalars['String']['output']>;
  lastActiveAt?: Maybe<Scalars['DateTime']['output']>;
  purgeAfter?: Maybe<Scalars['DateTime']['output']>;
  signInMethods: Array<AdminSignInMethod>;
  status: MemberStatus;
  suspendedUntil?: Maybe<Scalars['DateTime']['output']>;
};

export type AdminAccountsOutput = {
  __typename?: 'AdminAccountsOutput';
  accounts: Array<AdminAccount>;
};

export type AdminActivityCounts = {
  __typename?: 'AdminActivityCounts';
  blocksMade: Scalars['Int']['output'];
  blocksReceived: Scalars['Int']['output'];
  likes: Scalars['Int']['output'];
  matches: Scalars['Int']['output'];
  messagesSent: Scalars['Int']['output'];
  reportsMade: Scalars['Int']['output'];
  reportsReceived: Scalars['Int']['output'];
  swipes: Scalars['Int']['output'];
};

export type AdminAddBanEntryInput = {
  kind: BanEntryKind;
  note: Scalars['String']['input'];
  reason: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export type AdminAddBanEntryOutput = {
  __typename?: 'AdminAddBanEntryOutput';
  entry: BanEntry;
};

export type AdminAppConfigOutput = {
  __typename?: 'AdminAppConfigOutput';
  appConfig: AppConfig;
};

export type AdminAppealQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  status?: InputMaybe<AppealStatus>;
};

export type AdminAppealQueueOutput = {
  __typename?: 'AdminAppealQueueOutput';
  data: Array<AppealQueueItem>;
  pageInfo: PageInfo;
};

export type AdminAuditLogInput = {
  action?: InputMaybe<Scalars['String']['input']>;
  actorId?: InputMaybe<Scalars['String']['input']>;
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
  from?: InputMaybe<Scalars['DateTime']['input']>;
  targetUserId?: InputMaybe<Scalars['String']['input']>;
  to?: InputMaybe<Scalars['DateTime']['input']>;
};

export type AdminAuditLogOutput = {
  __typename?: 'AdminAuditLogOutput';
  data: Array<AuditLogEntry>;
  pageInfo: PageInfo;
};

export type AdminAuthPayload = {
  __typename?: 'AdminAuthPayload';
  accessToken: Scalars['String']['output'];
  accessTokenExpiresAt: Scalars['DateTime']['output'];
  admin: AdminMe;
  recoveryCodes?: Maybe<Array<Scalars['String']['output']>>;
  refreshToken: Scalars['String']['output'];
  refreshTokenExpiresAt: Scalars['DateTime']['output'];
};

export type AdminBanEntriesInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type AdminBanEntriesOutput = {
  __typename?: 'AdminBanEntriesOutput';
  data: Array<BanEntry>;
  pageInfo: PageInfo;
};

export type AdminCampaign = {
  __typename?: 'AdminCampaign';
  bodyEn: Scalars['String']['output'];
  bodyVi: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  ctaLabelEn?: Maybe<Scalars['String']['output']>;
  ctaLabelVi?: Maybe<Scalars['String']['output']>;
  ctaUrl?: Maybe<Scalars['String']['output']>;
  finishedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  previewEn: Scalars['String']['output'];
  previewVi: Scalars['String']['output'];
  scheduledAt?: Maybe<Scalars['DateTime']['output']>;
  segment: CampaignSegment;
  startedAt?: Maybe<Scalars['DateTime']['output']>;
  stats: CampaignStats;
  status: CampaignStatus;
  subjectEn: Scalars['String']['output'];
  subjectVi: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type AdminCampaignAudienceInput = {
  segment: CampaignSegment;
};

export type AdminCampaignAudienceOutput = {
  __typename?: 'AdminCampaignAudienceOutput';
  count: Scalars['Int']['output'];
};

export type AdminCampaignInput = {
  id: Scalars['ID']['input'];
};

export type AdminCampaignOutput = {
  __typename?: 'AdminCampaignOutput';
  campaign: AdminCampaign;
};

export type AdminCampaignPreviewInput = {
  id: Scalars['ID']['input'];
  locale: Locale;
};

export type AdminCampaignPreviewOutput = {
  __typename?: 'AdminCampaignPreviewOutput';
  html: Scalars['String']['output'];
  subject: Scalars['String']['output'];
};

export type AdminCampaignsInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type AdminCampaignsOutput = {
  __typename?: 'AdminCampaignsOutput';
  data: Array<AdminCampaign>;
  pageInfo: PageInfo;
};

export type AdminCancelCampaignInput = {
  id: Scalars['ID']['input'];
};

export type AdminCancelCampaignOutput = {
  __typename?: 'AdminCancelCampaignOutput';
  campaign: AdminCampaign;
};

export type AdminChangePasswordInput = {
  currentPassword: Scalars['String']['input'];
  newPassword: Scalars['String']['input'];
};

export type AdminChangePasswordOutput = {
  __typename?: 'AdminChangePasswordOutput';
  ok: Scalars['Boolean']['output'];
};

export type AdminClaimQueueItemInput = {
  id: Scalars['ID']['input'];
  type: QueueItemType;
};

export type AdminClaimQueueItemOutput = {
  __typename?: 'AdminClaimQueueItemOutput';
  claim: QueueClaim;
};

export type AdminCloseSupportRequestInput = {
  id: Scalars['ID']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  replyToMember?: InputMaybe<Scalars['Boolean']['input']>;
};

export type AdminCloseSupportRequestOutput = {
  __typename?: 'AdminCloseSupportRequestOutput';
  request: SupportRequest;
};

export type AdminConfirmTotpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
};

export type AdminConfirmTotpOutput = {
  __typename?: 'AdminConfirmTotpOutput';
  session: AdminAuthPayload;
};

export type AdminCreateAccountInput = {
  email: Scalars['String']['input'];
  role: RoleName;
};

export type AdminCreateAccountOutput = {
  __typename?: 'AdminCreateAccountOutput';
  account: AdminAccount;
  inviteEmailQueued: Scalars['Boolean']['output'];
  temporaryPassword: Scalars['String']['output'];
};

export type AdminCreateCampaignInput = {
  bodyEn: Scalars['String']['input'];
  bodyVi: Scalars['String']['input'];
  ctaLabelEn?: InputMaybe<Scalars['String']['input']>;
  ctaLabelVi?: InputMaybe<Scalars['String']['input']>;
  ctaUrl?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  previewEn?: InputMaybe<Scalars['String']['input']>;
  previewVi?: InputMaybe<Scalars['String']['input']>;
  segment: CampaignSegment;
  subjectEn: Scalars['String']['input'];
  subjectVi: Scalars['String']['input'];
};

export type AdminCreateCampaignOutput = {
  __typename?: 'AdminCreateCampaignOutput';
  campaign: AdminCampaign;
};

export type AdminCreatePromoCodeInput = {
  code: Scalars['String']['input'];
  durationDays: Scalars['Int']['input'];
  expiresAt?: InputMaybe<Scalars['DateTime']['input']>;
  maxRedemptions?: InputMaybe<Scalars['Int']['input']>;
  note?: InputMaybe<Scalars['String']['input']>;
  plan: SubscriptionTier;
};

export type AdminCreatePromoCodeOutput = {
  __typename?: 'AdminCreatePromoCodeOutput';
  promoCode: PromoCode;
};

export type AdminDecideBanAppealInput = {
  appealId: Scalars['ID']['input'];
  decision: AppealDecision;
  note: Scalars['String']['input'];
};

export type AdminDecideBanAppealOutput = {
  __typename?: 'AdminDecideBanAppealOutput';
  appeal: AppealQueueItem;
};

export type AdminDisableAccountInput = {
  adminId: Scalars['String']['input'];
};

export type AdminDisableAccountOutput = {
  __typename?: 'AdminDisableAccountOutput';
  account: AdminAccount;
};

export type AdminDiscoverySummary = {
  __typename?: 'AdminDiscoverySummary';
  ageMax: Scalars['Int']['output'];
  ageMin: Scalars['Int']['output'];
  interestedIn: Array<Scalars['String']['output']>;
  maxDistanceKm: Scalars['Int']['output'];
  paused: Scalars['Boolean']['output'];
};

export type AdminDismissFlagInput = {
  id: Scalars['ID']['input'];
};

export type AdminDismissFlagOutput = {
  __typename?: 'AdminDismissFlagOutput';
  flag: FlagQueueItem;
};

export type AdminEnableAccountInput = {
  adminId: Scalars['String']['input'];
};

export type AdminEnableAccountOutput = {
  __typename?: 'AdminEnableAccountOutput';
  account: AdminAccount;
};

export type AdminFlagInfo = {
  __typename?: 'AdminFlagInfo';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['String']['output'];
  priority: Scalars['String']['output'];
  resolution?: Maybe<Scalars['String']['output']>;
  resolvedAt?: Maybe<Scalars['DateTime']['output']>;
  type: Scalars['String']['output'];
};

export type AdminFlagQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  type?: InputMaybe<UserFlagType>;
};

export type AdminFlagQueueOutput = {
  __typename?: 'AdminFlagQueueOutput';
  data: Array<FlagQueueItem>;
  pageInfo: PageInfo;
};

export type AdminMe = {
  __typename?: 'AdminMe';
  email: Scalars['String']['output'];
  id: Scalars['String']['output'];
  mustChangePassword: Scalars['Boolean']['output'];
  permissions: Array<Scalars['String']['output']>;
  role: Scalars['String']['output'];
  totpEnabled: Scalars['Boolean']['output'];
};

export type AdminMeOutput = {
  __typename?: 'AdminMeOutput';
  admin: AdminMe;
};

/** Metric of the admin dashboard (ADM-40..48) */
export type AdminMetric =
  | 'ACTIVE_SUBSCRIPTIONS'
  | 'BANS'
  | 'DAU'
  | 'FIRST_MESSAGES'
  | 'MATCHES'
  | 'MAU'
  | 'MESSAGES'
  | 'ONBOARDING_COMPLETIONS'
  | 'REPORTS'
  | 'REVENUE'
  | 'SIGN_UPS'
  | 'SWIPES'
  | 'WAU';

export type AdminMetricPoint = {
  __typename?: 'AdminMetricPoint';
  date: Scalars['CalendarDate']['output'];
  value: Scalars['Float']['output'];
};

export type AdminMetricResult = {
  __typename?: 'AdminMetricResult';
  aggregation: MetricAggregation;
  metric: AdminMetric;
  platformApplied: Scalars['Boolean']['output'];
  series: Array<AdminMetricSeries>;
};

export type AdminMetricSeries = {
  __typename?: 'AdminMetricSeries';
  dimensionKey: Scalars['String']['output'];
  dimensions: Scalars['JSON']['output'];
  points: Array<AdminMetricPoint>;
  previousValue: Scalars['Float']['output'];
  primary: Scalars['Boolean']['output'];
  value: Scalars['Float']['output'];
};

export type AdminMetricsInput = {
  from: Scalars['CalendarDate']['input'];
  metrics: Array<AdminMetric>;
  platform?: InputMaybe<DevicePlatform>;
  to: Scalars['CalendarDate']['input'];
};

export type AdminMetricsOutput = {
  __typename?: 'AdminMetricsOutput';
  from: Scalars['CalendarDate']['output'];
  metrics: Array<AdminMetricResult>;
  previousFrom: Scalars['CalendarDate']['output'];
  previousTo: Scalars['CalendarDate']['output'];
  timeZone: Scalars['String']['output'];
  to: Scalars['CalendarDate']['output'];
};

export type AdminModerateUserInput = {
  days?: InputMaybe<Scalars['Int']['input']>;
  field?: InputMaybe<ClearableField>;
  note: Scalars['String']['input'];
  reason: Scalars['String']['input'];
  reportId?: InputMaybe<Scalars['ID']['input']>;
  type: ModerationActionType;
  userId: Scalars['ID']['input'];
};

export type AdminModerateUserOutput = {
  __typename?: 'AdminModerateUserOutput';
  action: ModerationAction;
};

export type AdminModerationActionsInput = {
  userId: Scalars['ID']['input'];
};

export type AdminModerationActionsOutput = {
  __typename?: 'AdminModerationActionsOutput';
  actions: Array<ModerationAction>;
};

export type AdminModerationEvent = {
  __typename?: 'AdminModerationEvent';
  action: Scalars['String']['output'];
  actorEmail?: Maybe<Scalars['String']['output']>;
  actorId?: Maybe<Scalars['String']['output']>;
  after?: Maybe<Scalars['JSON']['output']>;
  before?: Maybe<Scalars['JSON']['output']>;
  createdAt: Scalars['DateTime']['output'];
  entityId?: Maybe<Scalars['String']['output']>;
  entityType: Scalars['String']['output'];
  id: Scalars['String']['output'];
};

export type AdminModerationQueueCountsOutput = {
  __typename?: 'AdminModerationQueueCountsOutput';
  counts: ModerationQueueCounts;
};

export type AdminPhotoInfo = {
  __typename?: 'AdminPhotoInfo';
  createdAt: Scalars['DateTime']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['String']['output'];
  moderatedAt?: Maybe<Scalars['DateTime']['output']>;
  moderationStatus: Scalars['String']['output'];
  position: Scalars['Int']['output'];
  rejectionReason?: Maybe<Scalars['String']['output']>;
  screeningLabels?: Maybe<Scalars['JSON']['output']>;
  screeningStatus?: Maybe<Scalars['String']['output']>;
  url?: Maybe<Scalars['String']['output']>;
};

export type AdminPhotoQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type AdminPhotoQueueOutput = {
  __typename?: 'AdminPhotoQueueOutput';
  data: Array<PhotoQueueItem>;
  pageInfo: PageInfo;
};

export type AdminProfileInfo = {
  __typename?: 'AdminProfileInfo';
  age?: Maybe<Scalars['Int']['output']>;
  bio?: Maybe<Scalars['String']['output']>;
  birthday?: Maybe<Scalars['CalendarDate']['output']>;
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Scalars['String']['output']>;
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  locale?: Maybe<Scalars['String']['output']>;
};

export type AdminPromoCodesOutput = {
  __typename?: 'AdminPromoCodesOutput';
  promoCodes: Array<PromoCode>;
};

export type AdminPublishLegalDocumentInput = {
  content: Scalars['String']['input'];
  locale: Locale;
  type: LegalDocumentType;
  version: Scalars['String']['input'];
};

export type AdminPublishLegalDocumentOutput = {
  __typename?: 'AdminPublishLegalDocumentOutput';
  document: LegalDocument;
};

export type AdminRefreshInput = {
  refreshToken: Scalars['String']['input'];
};

export type AdminRefreshOutput = {
  __typename?: 'AdminRefreshOutput';
  session: AdminAuthPayload;
};

export type AdminReleaseQueueItemInput = {
  id: Scalars['ID']['input'];
  type: QueueItemType;
};

export type AdminReleaseQueueItemOutput = {
  __typename?: 'AdminReleaseQueueItemOutput';
  ok: Scalars['Boolean']['output'];
};

export type AdminRemoveBanEntryInput = {
  id: Scalars['ID']['input'];
  note: Scalars['String']['input'];
};

export type AdminRemoveBanEntryOutput = {
  __typename?: 'AdminRemoveBanEntryOutput';
  ok: Scalars['Boolean']['output'];
};

export type AdminReportInfo = {
  __typename?: 'AdminReportInfo';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['String']['output'];
  otherFirstName?: Maybe<Scalars['String']['output']>;
  otherUserId: Scalars['String']['output'];
  reasons: Array<Scalars['String']['output']>;
  resolution?: Maybe<Scalars['String']['output']>;
  resolvedAt?: Maybe<Scalars['DateTime']['output']>;
  status: Scalars['String']['output'];
};

export type AdminReportInput = {
  id: Scalars['ID']['input'];
};

export type AdminReportOutput = {
  __typename?: 'AdminReportOutput';
  report: ReportDetail;
};

export type AdminReportQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  reason?: InputMaybe<ReportReason>;
  status?: InputMaybe<ReportStatus>;
};

export type AdminReportQueueOutput = {
  __typename?: 'AdminReportQueueOutput';
  data: Array<ReportQueueItem>;
  pageInfo: PageInfo;
};

export type AdminResetTotpInput = {
  adminId: Scalars['String']['input'];
};

export type AdminResetTotpOutput = {
  __typename?: 'AdminResetTotpOutput';
  account: AdminAccount;
};

export type AdminResolveReportInput = {
  action?: InputMaybe<SanctionInput>;
  decision: ReportDecision;
  dismissReason?: InputMaybe<DismissReason>;
  note: Scalars['String']['input'];
  reportId: Scalars['ID']['input'];
};

export type AdminResolveReportOutput = {
  __typename?: 'AdminResolveReportOutput';
  report: ReportQueueItem;
};

export type AdminReviewPhotoInput = {
  decision: ModerationDecision;
  reason?: InputMaybe<Scalars['String']['input']>;
  reviewId: Scalars['ID']['input'];
};

export type AdminReviewPhotoOutput = {
  __typename?: 'AdminReviewPhotoOutput';
  item: PhotoQueueItem;
};

export type AdminReviewVerificationInput = {
  decision: ModerationDecision;
  reason?: InputMaybe<Scalars['String']['input']>;
  requestId: Scalars['ID']['input'];
};

export type AdminReviewVerificationOutput = {
  __typename?: 'AdminReviewVerificationOutput';
  item: VerificationQueueItem;
};

export type AdminSanction = {
  __typename?: 'AdminSanction';
  actorId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['String']['output'];
  note: Scalars['String']['output'];
  reason: Scalars['String']['output'];
  reportId?: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
};

export type AdminScheduleCampaignInput = {
  id: Scalars['ID']['input'];
  scheduledAt: Scalars['DateTime']['input'];
};

export type AdminScheduleCampaignOutput = {
  __typename?: 'AdminScheduleCampaignOutput';
  campaign: AdminCampaign;
};

export type AdminSessionInfo = {
  __typename?: 'AdminSessionInfo';
  appVersion?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  deviceName?: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  ip?: Maybe<Scalars['String']['output']>;
  lastUsedAt: Scalars['DateTime']['output'];
  platform: Scalars['String']['output'];
};

export type AdminSetAccountRoleInput = {
  adminId: Scalars['String']['input'];
  role: RoleName;
};

export type AdminSetAccountRoleOutput = {
  __typename?: 'AdminSetAccountRoleOutput';
  account: AdminAccount;
};

export type AdminSetPromoCodeActiveInput = {
  active: Scalars['Boolean']['input'];
  id: Scalars['String']['input'];
};

export type AdminSetPromoCodeActiveOutput = {
  __typename?: 'AdminSetPromoCodeActiveOutput';
  promoCode: PromoCode;
};

export type AdminSetupTotpInput = {
  challengeId: Scalars['String']['input'];
};

export type AdminSetupTotpOutput = {
  __typename?: 'AdminSetupTotpOutput';
  otpauthUri: Scalars['String']['output'];
  secret: Scalars['String']['output'];
};

export type AdminSignInInput = {
  email: Scalars['String']['input'];
  password: Scalars['String']['input'];
};

export type AdminSignInMethod = {
  __typename?: 'AdminSignInMethod';
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  provider: Scalars['String']['output'];
};

export type AdminSignInOutput = {
  __typename?: 'AdminSignInOutput';
  challengeId: Scalars['String']['output'];
  totpRequired: Scalars['Boolean']['output'];
  totpSetupRequired: Scalars['Boolean']['output'];
};

export type AdminSignOutOutput = {
  __typename?: 'AdminSignOutOutput';
  ok: Scalars['Boolean']['output'];
};

/** Whether a staff account can sign in (ACC-80..85) */
export type AdminStatus =
  | 'ACTIVE'
  | 'DISABLED';

export type AdminSubscriptionInfo = {
  __typename?: 'AdminSubscriptionInfo';
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  status?: Maybe<Scalars['String']['output']>;
  tier: SubscriptionTier;
};

export type AdminSupportRequestsInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  category?: InputMaybe<SupportCategory>;
  first?: Scalars['Int']['input'];
  status?: InputMaybe<SupportRequestStatus>;
};

export type AdminSupportRequestsOutput = {
  __typename?: 'AdminSupportRequestsOutput';
  data: Array<SupportRequest>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type AdminTestSendCampaignInput = {
  id: Scalars['ID']['input'];
  locale: Locale;
};

export type AdminTestSendCampaignOutput = {
  __typename?: 'AdminTestSendCampaignOutput';
  ok: Scalars['Boolean']['output'];
};

export type AdminUpdateAppConfigInput = {
  latestVersionAndroid?: InputMaybe<Scalars['String']['input']>;
  latestVersionIos?: InputMaybe<Scalars['String']['input']>;
  maintenanceEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maintenanceEndsAt?: InputMaybe<Scalars['DateTime']['input']>;
  maintenanceMessageEn?: InputMaybe<Scalars['String']['input']>;
  maintenanceMessageVi?: InputMaybe<Scalars['String']['input']>;
  minVersionAndroid?: InputMaybe<Scalars['String']['input']>;
  minVersionIos?: InputMaybe<Scalars['String']['input']>;
  storeUrlAndroid?: InputMaybe<Scalars['String']['input']>;
  storeUrlIos?: InputMaybe<Scalars['String']['input']>;
};

export type AdminUpdateAppConfigOutput = {
  __typename?: 'AdminUpdateAppConfigOutput';
  appConfig: AppConfig;
};

export type AdminUpdateCampaignInput = {
  bodyEn: Scalars['String']['input'];
  bodyVi: Scalars['String']['input'];
  ctaLabelEn?: InputMaybe<Scalars['String']['input']>;
  ctaLabelVi?: InputMaybe<Scalars['String']['input']>;
  ctaUrl?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['ID']['input'];
  name: Scalars['String']['input'];
  previewEn?: InputMaybe<Scalars['String']['input']>;
  previewVi?: InputMaybe<Scalars['String']['input']>;
  segment: CampaignSegment;
  subjectEn: Scalars['String']['input'];
  subjectVi: Scalars['String']['input'];
};

export type AdminUpdateCampaignOutput = {
  __typename?: 'AdminUpdateCampaignOutput';
  campaign: AdminCampaign;
};

export type AdminUserDetail = {
  __typename?: 'AdminUserDetail';
  account: AdminAccountInfo;
  counts: AdminActivityCounts;
  discovery?: Maybe<AdminDiscoverySummary>;
  flags: Array<AdminFlagInfo>;
  id: Scalars['String']['output'];
  moderationHistory: Array<AdminModerationEvent>;
  onBanList: Scalars['Boolean']['output'];
  photos: Array<AdminPhotoInfo>;
  profile: AdminProfileInfo;
  reportsMade: Array<AdminReportInfo>;
  reportsReceived: Array<AdminReportInfo>;
  sanctions: Array<AdminSanction>;
  sessions: Array<AdminSessionInfo>;
  subscription: AdminSubscriptionInfo;
};

export type AdminUserInput = {
  id: Scalars['String']['input'];
};

export type AdminUserListItem = {
  __typename?: 'AdminUserListItem';
  createdAt: Scalars['DateTime']['output'];
  deleted: Scalars['Boolean']['output'];
  email?: Maybe<Scalars['String']['output']>;
  firstName?: Maybe<Scalars['String']['output']>;
  flagged: Scalars['Boolean']['output'];
  hasOpenReport: Scalars['Boolean']['output'];
  id: Scalars['String']['output'];
  status: MemberStatus;
};

export type AdminUserOutput = {
  __typename?: 'AdminUserOutput';
  user: AdminUserDetail;
};

export type AdminUsersInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
  flagged?: InputMaybe<Scalars['Boolean']['input']>;
  hasOpenReport?: InputMaybe<Scalars['Boolean']['input']>;
  query?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<MemberStatus>;
  tier?: InputMaybe<SubscriptionTier>;
};

export type AdminUsersOutput = {
  __typename?: 'AdminUsersOutput';
  data: Array<AdminUserListItem>;
  pageInfo: PageInfo;
};

export type AdminVerificationQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type AdminVerificationQueueOutput = {
  __typename?: 'AdminVerificationQueueOutput';
  data: Array<VerificationQueueItem>;
  pageInfo: PageInfo;
};

export type AdminVerifyTotpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
};

export type AdminVerifyTotpOutput = {
  __typename?: 'AdminVerifyTotpOutput';
  session: AdminAuthPayload;
};

export type AnswerCallInput = {
  callId: Scalars['ID']['input'];
};

export type AnswerCallOutput = {
  __typename?: 'AnswerCallOutput';
  call: Call;
};

export type AppConfig = {
  __typename?: 'AppConfig';
  latestVersionAndroid?: Maybe<Scalars['String']['output']>;
  latestVersionIos?: Maybe<Scalars['String']['output']>;
  maintenance: Maintenance;
  minVersionAndroid?: Maybe<Scalars['String']['output']>;
  minVersionIos?: Maybe<Scalars['String']['output']>;
  storeUrlAndroid?: Maybe<Scalars['String']['output']>;
  storeUrlIos?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export type AppStatusOutput = {
  __typename?: 'AppStatusOutput';
  forceUpdate: Scalars['Boolean']['output'];
  maintenance: Maintenance;
  softUpdate: Scalars['Boolean']['output'];
  storeUrl?: Maybe<Scalars['String']['output']>;
};

/** Moderator decision on an appeal (MOD-85) */
export type AppealDecision =
  | 'OVERTURN'
  | 'UPHOLD';

export type AppealQueueItem = {
  __typename?: 'AppealQueueItem';
  action: AppealedAction;
  createdAt: Scalars['DateTime']['output'];
  decidedAt?: Maybe<Scalars['DateTime']['output']>;
  decidedBy?: Maybe<Scalars['ID']['output']>;
  id: Scalars['ID']['output'];
  locale: Scalars['String']['output'];
  message: Scalars['String']['output'];
  note?: Maybe<Scalars['String']['output']>;
  reports: Array<AppealReport>;
  status: AppealStatus;
  userId: Scalars['ID']['output'];
  userName?: Maybe<Scalars['String']['output']>;
  userStatus?: Maybe<Scalars['String']['output']>;
};

export type AppealReport = {
  __typename?: 'AppealReport';
  createdAt: Scalars['DateTime']['output'];
  details?: Maybe<Scalars['String']['output']>;
  evidenceCount: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  reasons: Array<ReportReason>;
  resolution?: Maybe<Scalars['String']['output']>;
  status: ReportStatus;
};

/** State of a ban or suspension appeal (MOD-81) */
export type AppealStatus =
  | 'NONE'
  | 'OVERTURNED'
  | 'PENDING'
  | 'UNAVAILABLE'
  | 'UPHELD';

export type AppealedAction = {
  __typename?: 'AppealedAction';
  actorId?: Maybe<Scalars['ID']['output']>;
  actorName?: Maybe<Scalars['String']['output']>;
  banEntries: Scalars['Int']['output'];
  createdAt: Scalars['DateTime']['output'];
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  note: Scalars['String']['output'];
  reason: Scalars['String']['output'];
  reportId?: Maybe<Scalars['ID']['output']>;
  type: ModerationActionType;
};

export type AppleFullNameInput = {
  familyName?: InputMaybe<Scalars['String']['input']>;
  givenName?: InputMaybe<Scalars['String']['input']>;
};

export type ApplyInviteCodeInput = {
  code: Scalars['String']['input'];
};

export type ApplyInviteCodeOutput = {
  __typename?: 'ApplyInviteCodeOutput';
  invite: MyInvite;
};

export type AuditLogEntry = {
  __typename?: 'AuditLogEntry';
  action: Scalars['String']['output'];
  actorEmail?: Maybe<Scalars['String']['output']>;
  actorId?: Maybe<Scalars['String']['output']>;
  after?: Maybe<Scalars['JSON']['output']>;
  before?: Maybe<Scalars['JSON']['output']>;
  createdAt: Scalars['DateTime']['output'];
  entityId?: Maybe<Scalars['String']['output']>;
  entityType: Scalars['String']['output'];
  id: Scalars['String']['output'];
  requestId?: Maybe<Scalars['String']['output']>;
  targetUserId?: Maybe<Scalars['String']['output']>;
};

export type AuthPayload = {
  __typename?: 'AuthPayload';
  accessToken: Scalars['String']['output'];
  accessTokenExpiresAt: Scalars['DateTime']['output'];
  isNewUser: Scalars['Boolean']['output'];
  needsConsent: Scalars['Boolean']['output'];
  refreshToken: Scalars['String']['output'];
  user: AuthUser;
};

export { AuthProvider };

export type AuthUser = {
  __typename?: 'AuthUser';
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  name?: Maybe<Scalars['String']['output']>;
  status: MemberStatus;
};

export type Balances = {
  __typename?: 'Balances';
  boosts: Scalars['Int']['output'];
  superLikes: Scalars['Int']['output'];
};

export type BanAppeal = {
  __typename?: 'BanAppeal';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  sanctionType: ModerationActionType;
  status: AppealStatus;
};

export type BanEntry = {
  __typename?: 'BanEntry';
  actionId?: Maybe<Scalars['ID']['output']>;
  actorId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  hashPrefix: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  kind: BanEntryKind;
  reason: Scalars['String']['output'];
  userId?: Maybe<Scalars['ID']['output']>;
};

/** Identity kind behind a ban-list hash (ACC-70) */
export type BanEntryKind =
  | 'EMAIL'
  | 'PHONE'
  | 'PROVIDER_SUBJECT';

export type BlockUserInput = {
  userId: Scalars['ID']['input'];
};

export type BlockUserOutput = {
  __typename?: 'BlockUserOutput';
  ok: Scalars['Boolean']['output'];
};

export type BoostRun = {
  __typename?: 'BoostRun';
  endsAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  likes: Scalars['Int']['output'];
  startsAt: Scalars['DateTime']['output'];
  views: Scalars['Int']['output'];
};

export type BoostStatus = {
  __typename?: 'BoostStatus';
  active?: Maybe<BoostRun>;
  balance: Scalars['Int']['output'];
  monthlyAllowance: Scalars['Int']['output'];
  remaining: Scalars['Int']['output'];
  resetsAt?: Maybe<Scalars['DateTime']['output']>;
  summary?: Maybe<BoostRun>;
};

export type Call = {
  __typename?: 'Call';
  answeredAt?: Maybe<Scalars['DateTime']['output']>;
  calleeId: Scalars['ID']['output'];
  callerId: Scalars['ID']['output'];
  conversationId: Scalars['ID']['output'];
  createdAt: Scalars['DateTime']['output'];
  durationS?: Maybe<Scalars['Int']['output']>;
  endReason?: Maybe<CallEndReason>;
  endedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  join?: Maybe<CallJoin>;
  other?: Maybe<PublicProfile>;
  outgoing: Scalars['Boolean']['output'];
  status: CallStatus;
};

export type CallChangedOutput = {
  __typename?: 'CallChangedOutput';
  call?: Maybe<Call>;
  conversationId: Scalars['ID']['output'];
  type: CallEventType;
  videoCalls?: Maybe<VideoCallSettings>;
};

/** Why a call ended without a hang-up (CHA-113, CHA-115) */
export type CallEndReason =
  | 'DROPPED'
  | 'LOCKED'
  | 'TIME_LIMIT'
  | 'UNAVAILABLE';

/** Video call event (CHA-118) */
export type CallEventType =
  | 'ACCEPTED'
  | 'CANCELLED'
  | 'DECLINED'
  | 'ENDED'
  | 'MISSED'
  | 'RINGING'
  | 'SETTINGS_CHANGED';

export type CallJoin = {
  __typename?: 'CallJoin';
  expiresAt: Scalars['DateTime']['output'];
  provider: Scalars['String']['output'];
  room: Scalars['String']['output'];
  token: Scalars['String']['output'];
  url?: Maybe<Scalars['String']['output']>;
};

export type CallLog = {
  __typename?: 'CallLog';
  durationS?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  status: CallStatus;
};

/** Video call state (CHA-108) */
export type CallStatus =
  | 'CANCELLED'
  | 'DECLINED'
  | 'ENDED'
  | 'MISSED'
  | 'ONGOING'
  | 'RINGING';

export type CampaignSegment =
  | 'ALL_OPTED_IN'
  | 'INACTIVE_14_DAYS'
  | 'INACTIVE_30_DAYS'
  | 'NO_PHOTOS';

export type CampaignStats = {
  __typename?: 'CampaignStats';
  failed: Scalars['Int']['output'];
  opened: Scalars['Int']['output'];
  queued: Scalars['Int']['output'];
  recipients: Scalars['Int']['output'];
  sent: Scalars['Int']['output'];
  skipped: Scalars['Int']['output'];
};

export type CampaignStatus =
  | 'CANCELLED'
  | 'DRAFT'
  | 'SCHEDULED'
  | 'SENDING'
  | 'SENT';

export type ChatConversation = {
  __typename?: 'ChatConversation';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  lastMessage?: Maybe<ChatMessage>;
  lastMessageAt?: Maybe<Scalars['DateTime']['output']>;
  matchId: Scalars['ID']['output'];
  other?: Maybe<PublicProfile>;
  otherLastReadMessageId?: Maybe<Scalars['ID']['output']>;
  otherUserId: Scalars['ID']['output'];
  unreadCount: Scalars['Int']['output'];
  videoCalls: VideoCallSettings;
};

export type ChatMessage = {
  __typename?: 'ChatMessage';
  call?: Maybe<CallLog>;
  clientMessageId: Scalars['String']['output'];
  conversationId: Scalars['ID']['output'];
  createdAt: Scalars['DateTime']['output'];
  gif?: Maybe<Gif>;
  id: Scalars['ID']['output'];
  kind: MessageKind;
  mine: Scalars['Boolean']['output'];
  photoUrl?: Maybe<Scalars['String']['output']>;
  senderId: Scalars['ID']['output'];
  status?: Maybe<MessageStatus>;
  text?: Maybe<Scalars['String']['output']>;
  unsendableUntil?: Maybe<Scalars['DateTime']['output']>;
  unsentAt?: Maybe<Scalars['DateTime']['output']>;
  voiceDurationMs?: Maybe<Scalars['Int']['output']>;
  voiceUrl?: Maybe<Scalars['String']['output']>;
  voiceWaveform: Array<Scalars['Int']['output']>;
};

export type ClearPassportOutput = {
  __typename?: 'ClearPassportOutput';
  passport: PassportStatus;
};

/** Profile text field `clear_content` blanks */
export type ClearableField =
  | 'BIO'
  | 'COMPANY'
  | 'JOB_TITLE'
  | 'PROMPTS'
  | 'SCHOOL';

export type CompleteOnboardingOutput = {
  __typename?: 'CompleteOnboardingOutput';
  me: Me;
};

export type ConfirmBirthdayInput = {
  birthday: Scalars['CalendarDate']['input'];
};

export type ConfirmBirthdayOutput = {
  __typename?: 'ConfirmBirthdayOutput';
  me: Me;
};

export type ConfirmEmailChangeInput = {
  code: Scalars['String']['input'];
};

export type ConfirmEmailChangeOutput = {
  __typename?: 'ConfirmEmailChangeOutput';
  email: Scalars['String']['output'];
};

export type ConfirmFileUploadInput = {
  id: Scalars['String']['input'];
};

export type ConfirmFileUploadOutput = {
  __typename?: 'ConfirmFileUploadOutput';
  file: File;
};

export type ConfirmPhoneChangeInput = {
  code: Scalars['String']['input'];
};

export type ConfirmPhoneChangeOutput = {
  __typename?: 'ConfirmPhoneChangeOutput';
  phone: Scalars['String']['output'];
};

export type ConfirmPhotoUploadInput = {
  height: Scalars['Int']['input'];
  position?: InputMaybe<Scalars['Int']['input']>;
  uploadId: Scalars['ID']['input'];
  width: Scalars['Int']['input'];
};

export type ConfirmPhotoUploadOutput = {
  __typename?: 'ConfirmPhotoUploadOutput';
  photo: Photo;
};

export type ConfirmSupportScreenshotUploadInput = {
  id: Scalars['ID']['input'];
};

export type ConfirmSupportScreenshotUploadOutput = {
  __typename?: 'ConfirmSupportScreenshotUploadOutput';
  file: File;
};

export type ConfirmVideoUploadInput = {
  durationMs: Scalars['Int']['input'];
  height: Scalars['Int']['input'];
  uploadId: Scalars['ID']['input'];
  width: Scalars['Int']['input'];
};

export type ConfirmVideoUploadOutput = {
  __typename?: 'ConfirmVideoUploadOutput';
  video: ProfileVideo;
};

export type ConnectSpotifyInput = {
  client: OAuthClient;
};

export type ConnectSpotifyOutput = {
  __typename?: 'ConnectSpotifyOutput';
  url: Scalars['String']['output'];
};

export type ConsentInput = {
  privacyVersion: Scalars['String']['input'];
  termsVersion: Scalars['String']['input'];
};

export { ConsumableKind };

export type ConsumableProduct = {
  __typename?: 'ConsumableProduct';
  kind: ConsumableKind;
  productId: Scalars['String']['output'];
  quantity: Scalars['Int']['output'];
};

export type ConsumableProductsOutput = {
  __typename?: 'ConsumableProductsOutput';
  products: Array<ConsumableProduct>;
};

export type ContactBlockConfigOutput = {
  __typename?: 'ContactBlockConfigOutput';
  maxHashes: Scalars['Int']['output'];
  pepper: Scalars['String']['output'];
  pepperVersion: Scalars['String']['output'];
};

export type ContactBlockSummary = {
  __typename?: 'ContactBlockSummary';
  count: Scalars['Int']['output'];
  pepperVersion?: Maybe<Scalars['String']['output']>;
  syncedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type ContactBlocksOutput = {
  __typename?: 'ContactBlocksOutput';
  summary: ContactBlockSummary;
};

export type ContactChangeRequest = {
  __typename?: 'ContactChangeRequest';
  expiresAt: Scalars['DateTime']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
};

export type ContactHashInput = {
  hash: Scalars['String']['input'];
  kind: ContactKind;
};

/** What a contact hash was made from (SAF-49) */
export type ContactKind =
  | 'EMAIL'
  | 'PHONE';

export type ConversationInput = {
  conversationId: Scalars['ID']['input'];
};

export type ConversationOutput = {
  __typename?: 'ConversationOutput';
  conversation: ChatConversation;
};

export type ConversationReadInput = {
  conversationId: Scalars['ID']['input'];
};

export type ConversationReadOutput = {
  __typename?: 'ConversationReadOutput';
  receipt: ConversationReadReceipt;
};

export type ConversationReadReceipt = {
  __typename?: 'ConversationReadReceipt';
  conversationId: Scalars['ID']['output'];
  lastReadAt?: Maybe<Scalars['DateTime']['output']>;
  lastReadMessageId?: Maybe<Scalars['ID']['output']>;
  userId: Scalars['ID']['output'];
};

export type ConversationsInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type ConversationsOutput = {
  __typename?: 'ConversationsOutput';
  data: Array<ChatConversation>;
  pageInfo: PageInfo;
};

export type CreateChatPhotoUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateChatPhotoUploadOutput = {
  __typename?: 'CreateChatPhotoUploadOutput';
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type CreateChatVoiceUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateChatVoiceUploadOutput = {
  __typename?: 'CreateChatVoiceUploadOutput';
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type CreatePhotoUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreatePhotoUploadOutput = {
  __typename?: 'CreatePhotoUploadOutput';
  upload: MediaUpload;
};

export type CreatePresignedUploadInput = {
  contentType: Scalars['String']['input'];
  expiresIn?: InputMaybe<Scalars['Int']['input']>;
  featureType: FileFeatureType;
  fileSize: Scalars['Int']['input'];
  filename: Scalars['String']['input'];
  folder?: InputMaybe<Scalars['String']['input']>;
  isPublic?: Scalars['Boolean']['input'];
};

export type CreatePresignedUploadOutput = {
  __typename?: 'CreatePresignedUploadOutput';
  upload: PresignedUpload;
};

export type CreateSupportScreenshotUploadInput = {
  contentType: Scalars['String']['input'];
  fileSize: Scalars['Int']['input'];
  filename: Scalars['String']['input'];
};

export type CreateSupportScreenshotUploadOutput = {
  __typename?: 'CreateSupportScreenshotUploadOutput';
  upload: PresignedUpload;
};

export type CreateVerificationUploadInput = {
  contentType: Scalars['String']['input'];
  requestId: Scalars['ID']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateVerificationUploadOutput = {
  __typename?: 'CreateVerificationUploadOutput';
  upload: VerificationUpload;
};

export type CreateVideoUploadInput = {
  contentType: Scalars['String']['input'];
  durationMs: Scalars['Int']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateVideoUploadOutput = {
  __typename?: 'CreateVideoUploadOutput';
  upload: MediaUpload;
};

export type DataExport = {
  __typename?: 'DataExport';
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  readyAt?: Maybe<Scalars['DateTime']['output']>;
  requestedAt: Scalars['DateTime']['output'];
  status: DataExportStatus;
};

/** State of a personal data export (ACC-140) */
export type DataExportStatus =
  | 'EXPIRED'
  | 'FAILED'
  | 'PENDING'
  | 'READY';

export type DeckCard = {
  __typename?: 'DeckCard';
  age?: Maybe<Scalars['Int']['output']>;
  bio?: Maybe<Scalars['String']['output']>;
  company?: Maybe<Scalars['String']['output']>;
  diet?: Maybe<Diet>;
  distanceKm?: Maybe<Scalars['Int']['output']>;
  drinking?: Maybe<Drinking>;
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  heightCm?: Maybe<Scalars['Int']['output']>;
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  lookingFor?: Maybe<LookingFor>;
  passportPlace?: Maybe<Place>;
  pets?: Maybe<Pets>;
  photos: Array<Photo>;
  prompts: Array<ProfilePromptAnswer>;
  recentlyActive: Scalars['Boolean']['output'];
  religion?: Maybe<Religion>;
  school?: Maybe<Scalars['String']['output']>;
  smoking?: Maybe<Smoking>;
  spotify?: Maybe<PublicSpotify>;
  superLikedYou: Scalars['Boolean']['output'];
  userId: Scalars['ID']['output'];
  verified: Scalars['Boolean']['output'];
  video?: Maybe<ProfileVideo>;
  workout?: Maybe<Workout>;
  zodiac?: Maybe<Zodiac>;
};

export type DeckWidened = {
  __typename?: 'DeckWidened';
  age: Scalars['Boolean']['output'];
  distance: Scalars['Boolean']['output'];
};

export type DeclineCallInput = {
  callId: Scalars['ID']['input'];
};

export type DeclineCallOutput = {
  __typename?: 'DeclineCallOutput';
  call: Call;
};

export type DeleteAccountInput = {
  reason?: InputMaybe<Scalars['String']['input']>;
};

export type DeleteAccountOutput = {
  __typename?: 'DeleteAccountOutput';
  deletion: AccountDeletion;
};

export type DeletePhotoInput = {
  id: Scalars['ID']['input'];
};

export type DeletePhotoOutput = {
  __typename?: 'DeletePhotoOutput';
  ok: Scalars['Boolean']['output'];
};

export type DeleteVideoOutput = {
  __typename?: 'DeleteVideoOutput';
  ok: Scalars['Boolean']['output'];
};

export type DeviceInput = {
  appVersion?: InputMaybe<Scalars['String']['input']>;
  deviceId: Scalars['String']['input'];
  deviceName?: InputMaybe<Scalars['String']['input']>;
  platform: DevicePlatform;
};

export { DevicePlatform };

export { Diet };

export type DisconnectSpotifyOutput = {
  __typename?: 'DisconnectSpotifyOutput';
  ok: Scalars['Boolean']['output'];
};

export type DiscoveryDeckInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type DiscoveryDeckOutput = {
  __typename?: 'DiscoveryDeckOutput';
  cards: Array<DeckCard>;
  exhausted: Scalars['Boolean']['output'];
  pageInfo: PageInfo;
  paused: Scalars['Boolean']['output'];
  widened?: Maybe<DeckWidened>;
};

export type DiscoverySettings = {
  __typename?: 'DiscoverySettings';
  ageMax: Scalars['Int']['output'];
  ageMin: Scalars['Int']['output'];
  maxDistanceKm: Scalars['Int']['output'];
  showGenders: Array<Gender>;
  widenWhenEmpty: Scalars['Boolean']['output'];
};

export type DismissBoostSummaryInput = {
  id: Scalars['ID']['input'];
};

export type DismissBoostSummaryOutput = {
  __typename?: 'DismissBoostSummaryOutput';
  boost: BoostStatus;
};

/** How a dismissed report is stored (MOD-15) */
export type DismissReason =
  | 'NOT_A_VIOLATION'
  | 'NO_ACTION';

export type DownloadDataExportInput = {
  id: Scalars['ID']['input'];
};

export type DownloadDataExportOutput = {
  __typename?: 'DownloadDataExportOutput';
  url: Scalars['String']['output'];
};

export { Drinking };

export type EndCallInput = {
  callId: Scalars['ID']['input'];
};

export type EndCallOutput = {
  __typename?: 'EndCallOutput';
  call: Call;
};

export { EntitlementSource };

export { EntitlementStatus };

export type EvidencePhoto = {
  __typename?: 'EvidencePhoto';
  photoId?: Maybe<Scalars['ID']['output']>;
  url: Scalars['String']['output'];
};

export type ExploreDeckInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
  theme: Scalars['String']['input'];
};

export type ExploreDeckOutput = {
  __typename?: 'ExploreDeckOutput';
  cards: Array<DeckCard>;
  exhausted: Scalars['Boolean']['output'];
  pageInfo: PageInfo;
  paused: Scalars['Boolean']['output'];
  widened?: Maybe<DeckWidened>;
};

export type ExtendMatchInput = {
  matchId: Scalars['ID']['input'];
};

export type ExtendMatchOutput = {
  __typename?: 'ExtendMatchOutput';
  match: Match;
};

export { FacebookTokenKind };

export type File = {
  __typename?: 'File';
  bucket: Scalars['String']['output'];
  contentType: Scalars['String']['output'];
  etag?: Maybe<Scalars['String']['output']>;
  featureType: FileFeatureType;
  id: Scalars['String']['output'];
  isPublic: Scalars['Boolean']['output'];
  key: Scalars['String']['output'];
  originalName: Scalars['String']['output'];
  size: Scalars['Int']['output'];
  status: FileStatus;
  url?: Maybe<Scalars['String']['output']>;
};

export { FileFeatureType };

export { FileStatus };

export type FlagQueueItem = {
  __typename?: 'FlagQueueItem';
  createdAt: Scalars['DateTime']['output'];
  details?: Maybe<Scalars['JSON']['output']>;
  id: Scalars['ID']['output'];
  priority: ModerationPriority;
  resolution?: Maybe<Scalars['String']['output']>;
  resolvedAt?: Maybe<Scalars['DateTime']['output']>;
  type: UserFlagType;
  userId: Scalars['ID']['output'];
  userName?: Maybe<Scalars['String']['output']>;
  userStatus?: Maybe<Scalars['String']['output']>;
};

export { Gender };

export type Gif = {
  __typename?: 'Gif';
  height: Scalars['Int']['output'];
  id: Scalars['String']['output'];
  stillUrl: Scalars['String']['output'];
  title: Scalars['String']['output'];
  url: Scalars['String']['output'];
  width: Scalars['Int']['output'];
};

export type Icebreaker = {
  __typename?: 'Icebreaker';
  key: Scalars['String']['output'];
  text: Scalars['String']['output'];
};

export type IcebreakersInput = {
  conversationId: Scalars['ID']['input'];
  locale?: InputMaybe<Scalars['String']['input']>;
};

export type IcebreakersOutput = {
  __typename?: 'IcebreakersOutput';
  icebreakers: Array<Icebreaker>;
};

export type JoinCallInput = {
  callId: Scalars['ID']['input'];
};

export type JoinCallOutput = {
  __typename?: 'JoinCallOutput';
  call: Call;
};

export type KeepCallAliveInput = {
  callId: Scalars['ID']['input'];
};

export type KeepCallAliveOutput = {
  __typename?: 'KeepCallAliveOutput';
  ok: Scalars['Boolean']['output'];
};

export type LegalDocument = {
  __typename?: 'LegalDocument';
  content: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  locale: Locale;
  publishedAt: Scalars['DateTime']['output'];
  type: LegalDocumentType;
  version: Scalars['String']['output'];
};

export type LegalDocumentInput = {
  locale?: Locale;
  type: LegalDocumentType;
};

export type LegalDocumentOutput = {
  __typename?: 'LegalDocumentOutput';
  document?: Maybe<LegalDocument>;
};

export { LegalDocumentType };

export type LegalDocumentVersion = {
  __typename?: 'LegalDocumentVersion';
  publishedAt?: Maybe<Scalars['DateTime']['output']>;
  type: LegalDocumentType;
  version?: Maybe<Scalars['String']['output']>;
};

export type LegalDocumentVersionsOutput = {
  __typename?: 'LegalDocumentVersionsOutput';
  versions: Array<LegalDocumentVersion>;
};

export type LikePreview = {
  __typename?: 'LikePreview';
  imageUrl?: Maybe<Scalars['String']['output']>;
};

export type LikesYouInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type LikesYouOutput = {
  __typename?: 'LikesYouOutput';
  count: Scalars['Int']['output'];
  pageInfo: PageInfo;
  previews: Array<LikePreview>;
  profiles: Array<LikesYouProfile>;
  unlocked: Scalars['Boolean']['output'];
};

export type LikesYouProfile = {
  __typename?: 'LikesYouProfile';
  isSuperLike: Scalars['Boolean']['output'];
  likedAt: Scalars['DateTime']['output'];
  profile: PublicProfile;
};

export type LinkAppleIdentityInput = {
  authorizationCode?: InputMaybe<Scalars['String']['input']>;
  identityToken: Scalars['String']['input'];
  rawNonce: Scalars['String']['input'];
};

export type LinkAppleIdentityOutput = {
  __typename?: 'LinkAppleIdentityOutput';
  identity: MemberIdentity;
};

export type LinkFacebookIdentityInput = {
  kind: FacebookTokenKind;
  nonce?: InputMaybe<Scalars['String']['input']>;
  token: Scalars['String']['input'];
};

export type LinkFacebookIdentityOutput = {
  __typename?: 'LinkFacebookIdentityOutput';
  identity: MemberIdentity;
};

export type LinkGoogleIdentityInput = {
  idToken: Scalars['String']['input'];
};

export type LinkGoogleIdentityOutput = {
  __typename?: 'LinkGoogleIdentityOutput';
  identity: MemberIdentity;
};

/** UI and email language */
export type Locale =
  | 'EN'
  | 'VI';

export { LookingFor };

export type Maintenance = {
  __typename?: 'Maintenance';
  enabled: Scalars['Boolean']['output'];
  endsAt?: Maybe<Scalars['DateTime']['output']>;
  messageEn?: Maybe<Scalars['String']['output']>;
  messageVi?: Maybe<Scalars['String']['output']>;
};

export type MarkConversationReadInput = {
  conversationId: Scalars['ID']['input'];
  messageId: Scalars['ID']['input'];
};

export type MarkConversationReadOutput = {
  __typename?: 'MarkConversationReadOutput';
  receipt: ConversationReadReceipt;
};

export type MarkMatchSeenInput = {
  matchId: Scalars['ID']['input'];
};

export type MarkMatchSeenOutput = {
  __typename?: 'MarkMatchSeenOutput';
  ok: Scalars['Boolean']['output'];
};

export type MarketingConsentSource =
  | 'BOUNCE'
  | 'COMPLAINT'
  | 'ONBOARDING'
  | 'ONE_CLICK'
  | 'SETTINGS'
  | 'UNSUBSCRIBE_LINK';

export type MarketingEmailConsent = {
  __typename?: 'MarketingEmailConsent';
  changedAt?: Maybe<Scalars['DateTime']['output']>;
  optIn: Scalars['Boolean']['output'];
  source?: Maybe<MarketingConsentSource>;
};

export type MarketingEmailConsentOutput = {
  __typename?: 'MarketingEmailConsentOutput';
  consent: MarketingEmailConsent;
};

export type Match = {
  __typename?: 'Match';
  canExtend: Scalars['Boolean']['output'];
  conversationId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  isNew: Scalars['Boolean']['output'];
  isSuperLike: Scalars['Boolean']['output'];
  lastMessage?: Maybe<ChatMessage>;
  other: PublicProfile;
  unreadCount: Scalars['Int']['output'];
};

export type MatchCreatedOutput = {
  __typename?: 'MatchCreatedOutput';
  match: Match;
};

export type MatchInput = {
  id: Scalars['ID']['input'];
};

export type MatchOutput = {
  __typename?: 'MatchOutput';
  match: Match;
};

export type MatchRemovedOutput = {
  __typename?: 'MatchRemovedOutput';
  matchId: Scalars['ID']['output'];
};

export type MatchesInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type MatchesOutput = {
  __typename?: 'MatchesOutput';
  data: Array<Match>;
  pageInfo: PageInfo;
};

export type Me = {
  __typename?: 'Me';
  birthday?: Maybe<Scalars['CalendarDate']['output']>;
  birthdayConfirmedAt?: Maybe<Scalars['DateTime']['output']>;
  email?: Maybe<Scalars['String']['output']>;
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  id: Scalars['ID']['output'];
  interestedIn: Array<Gender>;
  lat?: Maybe<Scalars['Float']['output']>;
  lng?: Maybe<Scalars['Float']['output']>;
  locale: Locale;
  locationUpdatedAt?: Maybe<Scalars['DateTime']['output']>;
  onboarding: OnboardingStatus;
  onboardingCompletedAt?: Maybe<Scalars['DateTime']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
  status: MemberStatus;
  timeZone: Scalars['String']['output'];
};

export type MeOutput = {
  __typename?: 'MeOutput';
  me: Me;
};

export type MediaUpload = {
  __typename?: 'MediaUpload';
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type MemberConsentSource =
  | 'ONBOARDING'
  | 'SETTINGS';

export type MemberIdentity = {
  __typename?: 'MemberIdentity';
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  phone?: Maybe<Scalars['String']['output']>;
  provider: AuthProvider;
};

export type MemberSession = {
  __typename?: 'MemberSession';
  createdAt: Scalars['DateTime']['output'];
  deviceId: Scalars['String']['output'];
  deviceName?: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  isCurrent: Scalars['Boolean']['output'];
  lastUsedAt: Scalars['DateTime']['output'];
  platform: DevicePlatform;
};

export { MemberStatus };

/** A member's verification state (MOD-63) */
export type MemberVerificationStatus =
  | 'APPROVED'
  | 'NONE'
  | 'PENDING'
  | 'REJECTED';

export type MessageAddedInput = {
  conversationId?: InputMaybe<Scalars['ID']['input']>;
};

export type MessageAddedOutput = {
  __typename?: 'MessageAddedOutput';
  message: ChatMessage;
};

/** Text, photo, GIF, voice message or call log entry (CHA-5) */
export type MessageKind =
  | 'CALL'
  | 'GIF'
  | 'PHOTO'
  | 'TEXT'
  | 'VOICE';

/** Delivery state of a message for its sender (CHA-11) */
export type MessageStatus =
  | 'READ'
  | 'SENDING'
  | 'SENT';

export type MessageUnsentInput = {
  conversationId?: InputMaybe<Scalars['ID']['input']>;
};

export type MessageUnsentOutput = {
  __typename?: 'MessageUnsentOutput';
  message: ChatMessage;
};

export type MessagesInput = {
  after?: InputMaybe<Scalars['ID']['input']>;
  before?: InputMaybe<Scalars['ID']['input']>;
  conversationId: Scalars['ID']['input'];
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type MessagesOutput = {
  __typename?: 'MessagesOutput';
  data: Array<ChatMessage>;
  pageInfo: PageInfo;
};

/** How daily values make the period value */
export type MetricAggregation =
  | 'AVERAGE'
  | 'LAST'
  | 'SUM';

export type ModerationAction = {
  __typename?: 'ModerationAction';
  acknowledgedAt?: Maybe<Scalars['DateTime']['output']>;
  actorId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  field?: Maybe<ClearableField>;
  id: Scalars['ID']['output'];
  note: Scalars['String']['output'];
  reason: Scalars['String']['output'];
  reportId?: Maybe<Scalars['ID']['output']>;
  type: ModerationActionType;
  userId: Scalars['ID']['output'];
};

/** Sanction or its lifting (moderation.md Actions) */
export type ModerationActionType =
  | 'BAN'
  | 'CLEAR_CONTENT'
  | 'RESTORE'
  | 'SUSPEND'
  | 'WARN';

/** Moderator decision on a queued photo or verification request */
export type ModerationDecision =
  | 'APPROVE'
  | 'REJECT';

export type ModerationNotice = {
  __typename?: 'ModerationNotice';
  createdAt: Scalars['DateTime']['output'];
  field?: Maybe<ClearableField>;
  id: Scalars['ID']['output'];
  type: ModerationActionType;
};

/** Queue priority (MOD-13) */
export type ModerationPriority =
  | 'NORMAL'
  | 'URGENT';

export type ModerationQueueCounts = {
  __typename?: 'ModerationQueueCounts';
  autoHidden: Scalars['Int']['output'];
  myClaims: Scalars['Int']['output'];
  oldestOpenReportAt?: Maybe<Scalars['DateTime']['output']>;
  oldestPendingPhotoAt?: Maybe<Scalars['DateTime']['output']>;
  oldestPendingVerificationAt?: Maybe<Scalars['DateTime']['output']>;
  openFlags: Scalars['Int']['output'];
  pendingAppeals: Scalars['Int']['output'];
  pendingPhotos: Scalars['Int']['output'];
  pendingVerifications: Scalars['Int']['output'];
  reportsByStatus: Array<ReportStatusCount>;
};

export type Mutation = {
  __typename?: 'Mutation';
  acceptConsent: AcceptConsentOutput;
  acknowledgeModerationNotice: AcknowledgeModerationNoticeOutput;
  activateBoost: ActivateBoostOutput;
  adminAddBanEntry: AdminAddBanEntryOutput;
  adminCancelCampaign: AdminCancelCampaignOutput;
  adminChangePassword: AdminChangePasswordOutput;
  adminClaimQueueItem: AdminClaimQueueItemOutput;
  adminCloseSupportRequest: AdminCloseSupportRequestOutput;
  adminConfirmTotp: AdminConfirmTotpOutput;
  adminCreateAccount: AdminCreateAccountOutput;
  adminCreateCampaign: AdminCreateCampaignOutput;
  adminCreatePromoCode: AdminCreatePromoCodeOutput;
  adminDecideBanAppeal: AdminDecideBanAppealOutput;
  adminDisableAccount: AdminDisableAccountOutput;
  adminDismissFlag: AdminDismissFlagOutput;
  adminEnableAccount: AdminEnableAccountOutput;
  adminModerateUser: AdminModerateUserOutput;
  adminPublishLegalDocument: AdminPublishLegalDocumentOutput;
  adminRefresh: AdminRefreshOutput;
  adminReleaseQueueItem: AdminReleaseQueueItemOutput;
  adminRemoveBanEntry: AdminRemoveBanEntryOutput;
  adminResetTotp: AdminResetTotpOutput;
  adminResolveReport: AdminResolveReportOutput;
  adminReviewPhoto: AdminReviewPhotoOutput;
  adminReviewVerification: AdminReviewVerificationOutput;
  adminScheduleCampaign: AdminScheduleCampaignOutput;
  adminSetAccountRole: AdminSetAccountRoleOutput;
  adminSetPromoCodeActive: AdminSetPromoCodeActiveOutput;
  adminSetupTotp: AdminSetupTotpOutput;
  adminSignIn: AdminSignInOutput;
  adminSignOut: AdminSignOutOutput;
  adminTestSendCampaign: AdminTestSendCampaignOutput;
  adminUpdateAppConfig: AdminUpdateAppConfigOutput;
  adminUpdateCampaign: AdminUpdateCampaignOutput;
  adminVerifyTotp: AdminVerifyTotpOutput;
  answerCall: AnswerCallOutput;
  applyInviteCode: ApplyInviteCodeOutput;
  blockUser: BlockUserOutput;
  clearPassport: ClearPassportOutput;
  completeOnboarding: CompleteOnboardingOutput;
  confirmBirthday: ConfirmBirthdayOutput;
  confirmEmailChange: ConfirmEmailChangeOutput;
  confirmFileUpload: ConfirmFileUploadOutput;
  confirmPhoneChange: ConfirmPhoneChangeOutput;
  confirmPhotoUpload: ConfirmPhotoUploadOutput;
  confirmSupportScreenshotUpload: ConfirmSupportScreenshotUploadOutput;
  confirmVideoUpload: ConfirmVideoUploadOutput;
  connectSpotify: ConnectSpotifyOutput;
  createChatPhotoUpload: CreateChatPhotoUploadOutput;
  createChatVoiceUpload: CreateChatVoiceUploadOutput;
  createPhotoUpload: CreatePhotoUploadOutput;
  createPresignedUpload: CreatePresignedUploadOutput;
  createSupportScreenshotUpload: CreateSupportScreenshotUploadOutput;
  createVerificationUpload: CreateVerificationUploadOutput;
  createVideoUpload: CreateVideoUploadOutput;
  declineCall: DeclineCallOutput;
  deleteAccount: DeleteAccountOutput;
  deletePhoto: DeletePhotoOutput;
  deleteVideo: DeleteVideoOutput;
  disconnectSpotify: DisconnectSpotifyOutput;
  dismissBoostSummary: DismissBoostSummaryOutput;
  downloadDataExport: DownloadDataExportOutput;
  endCall: EndCallOutput;
  extendMatch: ExtendMatchOutput;
  joinCall: JoinCallOutput;
  keepCallAlive: KeepCallAliveOutput;
  linkAppleIdentity: LinkAppleIdentityOutput;
  linkFacebookIdentity: LinkFacebookIdentityOutput;
  linkGoogleIdentity: LinkGoogleIdentityOutput;
  markConversationRead: MarkConversationReadOutput;
  markMatchSeen: MarkMatchSeenOutput;
  pauseProfile: PauseProfileOutput;
  redeemPromoCode: RedeemPromoCodeOutput;
  refreshSession: RefreshSessionOutput;
  registerPushToken: RegisterPushTokenOutput;
  removeAllContactBlocks: RemoveAllContactBlocksOutput;
  reorderPhotos: ReorderPhotosOutput;
  reportUser: ReportUserOutput;
  requestDataExport: RequestDataExportOutput;
  requestEmailChange: RequestEmailChangeOutput;
  requestEmailOtp: RequestEmailOtpOutput;
  requestPhoneChange: RequestPhoneChangeOutput;
  requestPhoneOtp: RequestPhoneOtpOutput;
  restoreAccount: RestoreAccountOutput;
  restorePurchases: RestorePurchasesOutput;
  resumeProfile: ResumeProfileOutput;
  revokeSession: RevokeSessionOutput;
  rewind: RewindOutput;
  sendMessage: SendMessageOutput;
  setMarketingEmailOptIn: SetMarketingEmailOptInOutput;
  setPassportLocation: SetPassportLocationOutput;
  setSpotifyAnthem: SetSpotifyAnthemOutput;
  setTyping: SetTypingOutput;
  setVideoCalls: SetVideoCallsOutput;
  signInWithApple: SignInWithAppleOutput;
  signInWithFacebook: SignInWithFacebookOutput;
  signInWithGoogle: SignInWithGoogleOutput;
  signOut: SignOutOutput;
  signOutEverywhere: SignOutEverywhereOutput;
  startCall: StartCallOutput;
  startVerification: StartVerificationOutput;
  submitBanAppeal: SubmitBanAppealOutput;
  submitSupportRequest: SubmitSupportRequestOutput;
  submitVerification: SubmitVerificationOutput;
  swipe: SwipeOutput;
  syncContactBlocks: SyncContactBlocksOutput;
  unlinkIdentity: UnlinkIdentityOutput;
  unmatch: UnmatchOutput;
  unregisterPushToken: UnregisterPushTokenOutput;
  unsendMessage: UnsendMessageOutput;
  unsubscribeMarketingEmail: UnsubscribeMarketingEmailOutput;
  updateDiscoverySettings: UpdateDiscoverySettingsOutput;
  updateLocale: UpdateLocaleOutput;
  updateLocation: UpdateLocationOutput;
  updateNotificationPreferences: UpdateNotificationPreferencesOutput;
  updateOnboarding: UpdateOnboardingOutput;
  updateProfile: UpdateProfileOutput;
  verifyAppStoreConsumable: VerifyAppStoreConsumableOutput;
  verifyAppStorePurchase: VerifyAppStorePurchaseOutput;
  verifyEmailOtp: VerifyEmailOtpOutput;
  verifyPhoneOtp: VerifyPhoneOtpOutput;
  verifyPlayConsumable: VerifyPlayConsumableOutput;
  verifyPlayPurchase: VerifyPlayPurchaseOutput;
};


export type MutationAcceptConsentArgs = {
  input: AcceptConsentInput;
};


export type MutationAcknowledgeModerationNoticeArgs = {
  input: AcknowledgeModerationNoticeInput;
};


export type MutationAdminAddBanEntryArgs = {
  input: AdminAddBanEntryInput;
};


export type MutationAdminCancelCampaignArgs = {
  input: AdminCancelCampaignInput;
};


export type MutationAdminChangePasswordArgs = {
  input: AdminChangePasswordInput;
};


export type MutationAdminClaimQueueItemArgs = {
  input: AdminClaimQueueItemInput;
};


export type MutationAdminCloseSupportRequestArgs = {
  input: AdminCloseSupportRequestInput;
};


export type MutationAdminConfirmTotpArgs = {
  input: AdminConfirmTotpInput;
};


export type MutationAdminCreateAccountArgs = {
  input: AdminCreateAccountInput;
};


export type MutationAdminCreateCampaignArgs = {
  input: AdminCreateCampaignInput;
};


export type MutationAdminCreatePromoCodeArgs = {
  input: AdminCreatePromoCodeInput;
};


export type MutationAdminDecideBanAppealArgs = {
  input: AdminDecideBanAppealInput;
};


export type MutationAdminDisableAccountArgs = {
  input: AdminDisableAccountInput;
};


export type MutationAdminDismissFlagArgs = {
  input: AdminDismissFlagInput;
};


export type MutationAdminEnableAccountArgs = {
  input: AdminEnableAccountInput;
};


export type MutationAdminModerateUserArgs = {
  input: AdminModerateUserInput;
};


export type MutationAdminPublishLegalDocumentArgs = {
  input: AdminPublishLegalDocumentInput;
};


export type MutationAdminRefreshArgs = {
  input: AdminRefreshInput;
};


export type MutationAdminReleaseQueueItemArgs = {
  input: AdminReleaseQueueItemInput;
};


export type MutationAdminRemoveBanEntryArgs = {
  input: AdminRemoveBanEntryInput;
};


export type MutationAdminResetTotpArgs = {
  input: AdminResetTotpInput;
};


export type MutationAdminResolveReportArgs = {
  input: AdminResolveReportInput;
};


export type MutationAdminReviewPhotoArgs = {
  input: AdminReviewPhotoInput;
};


export type MutationAdminReviewVerificationArgs = {
  input: AdminReviewVerificationInput;
};


export type MutationAdminScheduleCampaignArgs = {
  input: AdminScheduleCampaignInput;
};


export type MutationAdminSetAccountRoleArgs = {
  input: AdminSetAccountRoleInput;
};


export type MutationAdminSetPromoCodeActiveArgs = {
  input: AdminSetPromoCodeActiveInput;
};


export type MutationAdminSetupTotpArgs = {
  input: AdminSetupTotpInput;
};


export type MutationAdminSignInArgs = {
  input: AdminSignInInput;
};


export type MutationAdminTestSendCampaignArgs = {
  input: AdminTestSendCampaignInput;
};


export type MutationAdminUpdateAppConfigArgs = {
  input: AdminUpdateAppConfigInput;
};


export type MutationAdminUpdateCampaignArgs = {
  input: AdminUpdateCampaignInput;
};


export type MutationAdminVerifyTotpArgs = {
  input: AdminVerifyTotpInput;
};


export type MutationAnswerCallArgs = {
  input: AnswerCallInput;
};


export type MutationApplyInviteCodeArgs = {
  input: ApplyInviteCodeInput;
};


export type MutationBlockUserArgs = {
  input: BlockUserInput;
};


export type MutationConfirmBirthdayArgs = {
  input: ConfirmBirthdayInput;
};


export type MutationConfirmEmailChangeArgs = {
  input: ConfirmEmailChangeInput;
};


export type MutationConfirmFileUploadArgs = {
  input: ConfirmFileUploadInput;
};


export type MutationConfirmPhoneChangeArgs = {
  input: ConfirmPhoneChangeInput;
};


export type MutationConfirmPhotoUploadArgs = {
  input: ConfirmPhotoUploadInput;
};


export type MutationConfirmSupportScreenshotUploadArgs = {
  input: ConfirmSupportScreenshotUploadInput;
};


export type MutationConfirmVideoUploadArgs = {
  input: ConfirmVideoUploadInput;
};


export type MutationConnectSpotifyArgs = {
  input: ConnectSpotifyInput;
};


export type MutationCreateChatPhotoUploadArgs = {
  input: CreateChatPhotoUploadInput;
};


export type MutationCreateChatVoiceUploadArgs = {
  input: CreateChatVoiceUploadInput;
};


export type MutationCreatePhotoUploadArgs = {
  input: CreatePhotoUploadInput;
};


export type MutationCreatePresignedUploadArgs = {
  input: CreatePresignedUploadInput;
};


export type MutationCreateSupportScreenshotUploadArgs = {
  input: CreateSupportScreenshotUploadInput;
};


export type MutationCreateVerificationUploadArgs = {
  input: CreateVerificationUploadInput;
};


export type MutationCreateVideoUploadArgs = {
  input: CreateVideoUploadInput;
};


export type MutationDeclineCallArgs = {
  input: DeclineCallInput;
};


export type MutationDeleteAccountArgs = {
  input: DeleteAccountInput;
};


export type MutationDeletePhotoArgs = {
  input: DeletePhotoInput;
};


export type MutationDismissBoostSummaryArgs = {
  input: DismissBoostSummaryInput;
};


export type MutationDownloadDataExportArgs = {
  input: DownloadDataExportInput;
};


export type MutationEndCallArgs = {
  input: EndCallInput;
};


export type MutationExtendMatchArgs = {
  input: ExtendMatchInput;
};


export type MutationJoinCallArgs = {
  input: JoinCallInput;
};


export type MutationKeepCallAliveArgs = {
  input: KeepCallAliveInput;
};


export type MutationLinkAppleIdentityArgs = {
  input: LinkAppleIdentityInput;
};


export type MutationLinkFacebookIdentityArgs = {
  input: LinkFacebookIdentityInput;
};


export type MutationLinkGoogleIdentityArgs = {
  input: LinkGoogleIdentityInput;
};


export type MutationMarkConversationReadArgs = {
  input: MarkConversationReadInput;
};


export type MutationMarkMatchSeenArgs = {
  input: MarkMatchSeenInput;
};


export type MutationRedeemPromoCodeArgs = {
  input: RedeemPromoCodeInput;
};


export type MutationRefreshSessionArgs = {
  input: RefreshSessionInput;
};


export type MutationRegisterPushTokenArgs = {
  input: RegisterPushTokenInput;
};


export type MutationReorderPhotosArgs = {
  input: ReorderPhotosInput;
};


export type MutationReportUserArgs = {
  input: ReportUserInput;
};


export type MutationRequestEmailChangeArgs = {
  input: RequestEmailChangeInput;
};


export type MutationRequestEmailOtpArgs = {
  input: RequestEmailOtpInput;
};


export type MutationRequestPhoneChangeArgs = {
  input: RequestPhoneChangeInput;
};


export type MutationRequestPhoneOtpArgs = {
  input: RequestPhoneOtpInput;
};


export type MutationRestoreAccountArgs = {
  input: RestoreAccountInput;
};


export type MutationRestorePurchasesArgs = {
  input: RestorePurchasesInput;
};


export type MutationRevokeSessionArgs = {
  input: RevokeSessionInput;
};


export type MutationSendMessageArgs = {
  input: SendMessageInput;
};


export type MutationSetMarketingEmailOptInArgs = {
  input: SetMarketingEmailOptInInput;
};


export type MutationSetPassportLocationArgs = {
  input: SetPassportLocationInput;
};


export type MutationSetSpotifyAnthemArgs = {
  input: SetSpotifyAnthemInput;
};


export type MutationSetTypingArgs = {
  input: SetTypingInput;
};


export type MutationSetVideoCallsArgs = {
  input: SetVideoCallsInput;
};


export type MutationSignInWithAppleArgs = {
  input: SignInWithAppleInput;
};


export type MutationSignInWithFacebookArgs = {
  input: SignInWithFacebookInput;
};


export type MutationSignInWithGoogleArgs = {
  input: SignInWithGoogleInput;
};


export type MutationStartCallArgs = {
  input: StartCallInput;
};


export type MutationSubmitBanAppealArgs = {
  input: SubmitBanAppealInput;
};


export type MutationSubmitSupportRequestArgs = {
  input: SubmitSupportRequestInput;
};


export type MutationSubmitVerificationArgs = {
  input: SubmitVerificationInput;
};


export type MutationSwipeArgs = {
  input: SwipeInput;
};


export type MutationSyncContactBlocksArgs = {
  input: SyncContactBlocksInput;
};


export type MutationUnlinkIdentityArgs = {
  input: UnlinkIdentityInput;
};


export type MutationUnmatchArgs = {
  input: UnmatchInput;
};


export type MutationUnregisterPushTokenArgs = {
  input: UnregisterPushTokenInput;
};


export type MutationUnsendMessageArgs = {
  input: UnsendMessageInput;
};


export type MutationUnsubscribeMarketingEmailArgs = {
  input: UnsubscribeMarketingEmailInput;
};


export type MutationUpdateDiscoverySettingsArgs = {
  input: UpdateDiscoverySettingsInput;
};


export type MutationUpdateLocaleArgs = {
  input: UpdateLocaleInput;
};


export type MutationUpdateLocationArgs = {
  input: UpdateLocationInput;
};


export type MutationUpdateNotificationPreferencesArgs = {
  input: UpdateNotificationPreferencesInput;
};


export type MutationUpdateOnboardingArgs = {
  input: UpdateOnboardingInput;
};


export type MutationUpdateProfileArgs = {
  input: UpdateProfileInput;
};


export type MutationVerifyAppStoreConsumableArgs = {
  input: VerifyAppStoreConsumableInput;
};


export type MutationVerifyAppStorePurchaseArgs = {
  input: VerifyAppStorePurchaseInput;
};


export type MutationVerifyEmailOtpArgs = {
  input: VerifyEmailOtpInput;
};


export type MutationVerifyPhoneOtpArgs = {
  input: VerifyPhoneOtpInput;
};


export type MutationVerifyPlayConsumableArgs = {
  input: VerifyPlayConsumableInput;
};


export type MutationVerifyPlayPurchaseArgs = {
  input: VerifyPlayPurchaseInput;
};

export type MyBalancesOutput = {
  __typename?: 'MyBalancesOutput';
  balances: Balances;
};

export type MyBoostOutput = {
  __typename?: 'MyBoostOutput';
  boost: BoostStatus;
};

export type MyCardPreviewOutput = {
  __typename?: 'MyCardPreviewOutput';
  card: DeckCard;
};

export type MyConnectedAccountsOutput = {
  __typename?: 'MyConnectedAccountsOutput';
  spotify?: Maybe<MySpotify>;
};

export type MyDataExportOutput = {
  __typename?: 'MyDataExportOutput';
  dataExport?: Maybe<DataExport>;
};

export type MyDiscoverySettingsOutput = {
  __typename?: 'MyDiscoverySettingsOutput';
  settings: DiscoverySettings;
};

export type MyIdentitiesOutput = {
  __typename?: 'MyIdentitiesOutput';
  identities: Array<MemberIdentity>;
};

export type MyInvite = {
  __typename?: 'MyInvite';
  canApplyCode: Scalars['Boolean']['output'];
  code: Scalars['String']['output'];
  invited: Scalars['Boolean']['output'];
  link: Scalars['String']['output'];
  maxRewards: Scalars['Int']['output'];
  pendingCount: Scalars['Int']['output'];
  rewardDays: Scalars['Int']['output'];
  rewardedCount: Scalars['Int']['output'];
};

export type MyInviteOutput = {
  __typename?: 'MyInviteOutput';
  invite: MyInvite;
};

export type MyModerationNoticesOutput = {
  __typename?: 'MyModerationNoticesOutput';
  notices: Array<ModerationNotice>;
};

export type MyPassportOutput = {
  __typename?: 'MyPassportOutput';
  passport: PassportStatus;
};

export type MyPhotosOutput = {
  __typename?: 'MyPhotosOutput';
  photos: Array<Photo>;
};

export type MyProfile = {
  __typename?: 'MyProfile';
  bio?: Maybe<Scalars['String']['output']>;
  canGoIncognito: Scalars['Boolean']['output'];
  canHideAgeDistance: Scalars['Boolean']['output'];
  company?: Maybe<Scalars['String']['output']>;
  diet?: Maybe<Diet>;
  drinking?: Maybe<Drinking>;
  heightCm?: Maybe<Scalars['Int']['output']>;
  hideAge: Scalars['Boolean']['output'];
  hideDistance: Scalars['Boolean']['output'];
  incognito: Scalars['Boolean']['output'];
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  lookingFor?: Maybe<LookingFor>;
  paused: Scalars['Boolean']['output'];
  pausedAt?: Maybe<Scalars['DateTime']['output']>;
  pets?: Maybe<Pets>;
  prompts: Array<ProfilePromptAnswer>;
  religion?: Maybe<Religion>;
  school?: Maybe<Scalars['String']['output']>;
  showGender: Scalars['Boolean']['output'];
  showRecentlyActive: Scalars['Boolean']['output'];
  smoking?: Maybe<Smoking>;
  workout?: Maybe<Workout>;
  zodiac?: Maybe<Zodiac>;
};

export type MyProfileOutput = {
  __typename?: 'MyProfileOutput';
  profile: MyProfile;
};

export type MySessionsOutput = {
  __typename?: 'MySessionsOutput';
  sessions: Array<MemberSession>;
};

export type MySpotify = {
  __typename?: 'MySpotify';
  anthem?: Maybe<SpotifyTrack>;
  connectedAt: Scalars['DateTime']['output'];
  displayName?: Maybe<Scalars['String']['output']>;
  topArtists: Array<SpotifyArtist>;
};

export type MySubscription = {
  __typename?: 'MySubscription';
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  isTrial: Scalars['Boolean']['output'];
  managementUrl?: Maybe<Scalars['String']['output']>;
  plan: SubscriptionTier;
  source?: Maybe<EntitlementSource>;
  status?: Maybe<EntitlementStatus>;
  store?: Maybe<SubscriptionStore>;
  willRenew: Scalars['Boolean']['output'];
};

export type MySubscriptionOutput = {
  __typename?: 'MySubscriptionOutput';
  subscription: MySubscription;
};

export type MyVerification = {
  __typename?: 'MyVerification';
  attemptsLeft: Scalars['Int']['output'];
  badge: Scalars['Boolean']['output'];
  reason?: Maybe<Scalars['String']['output']>;
  status: MemberVerificationStatus;
  verifiedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type MyVerificationOutput = {
  __typename?: 'MyVerificationOutput';
  verification: MyVerification;
};

export type MyVideoOutput = {
  __typename?: 'MyVideoOutput';
  video?: Maybe<ProfileVideo>;
};

export type NotificationPreferences = {
  __typename?: 'NotificationPreferences';
  accountUpdates: Scalars['Boolean']['output'];
  newMatch: Scalars['Boolean']['output'];
  newMessage: Scalars['Boolean']['output'];
  superLike: Scalars['Boolean']['output'];
};

export type NotificationPreferencesOutput = {
  __typename?: 'NotificationPreferencesOutput';
  preferences: NotificationPreferences;
};

/** App that started an account connection (PRO-160) */
export type OAuthClient =
  | 'MOBILE'
  | 'WEB';

export type OnboardingStatus = {
  __typename?: 'OnboardingStatus';
  completed: Scalars['Boolean']['output'];
  nextStep: OnboardingStep;
};

export { OnboardingStep };

export type OtpChallenge = {
  __typename?: 'OtpChallenge';
  challengeId: Scalars['String']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
};

export type PageInfo = {
  __typename?: 'PageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  startCursor?: Maybe<Scalars['String']['output']>;
};

export type PassportStatus = {
  __typename?: 'PassportStatus';
  active?: Maybe<Place>;
  canUsePassport: Scalars['Boolean']['output'];
  recent: Array<Place>;
  setAt?: Maybe<Scalars['DateTime']['output']>;
};

export type PauseProfileOutput = {
  __typename?: 'PauseProfileOutput';
  profile: MyProfile;
};

export { Pets };

export type PhoneCountriesOutput = {
  __typename?: 'PhoneCountriesOutput';
  countries: Array<PhoneCountry>;
};

export type PhoneCountry = {
  __typename?: 'PhoneCountry';
  code: Scalars['String']['output'];
  dialCode: Scalars['String']['output'];
};

export type Photo = {
  __typename?: 'Photo';
  contentType: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  height: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  moderationStatus: PhotoModerationStatus;
  position: Scalars['Int']['output'];
  rejectionReason?: Maybe<Scalars['String']['output']>;
  sizeBytes: Scalars['Int']['output'];
  updatedAt: Scalars['DateTime']['output'];
  url: Scalars['String']['output'];
  width: Scalars['Int']['output'];
};

export type PhotoLabel = {
  __typename?: 'PhotoLabel';
  confidence: Scalars['Float']['output'];
  name: Scalars['String']['output'];
  parent: Scalars['String']['output'];
};

export { PhotoModerationStatus };

export type PhotoQueueItem = {
  __typename?: 'PhotoQueueItem';
  claim?: Maybe<QueueClaim>;
  createdAt: Scalars['DateTime']['output'];
  faceCount?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  imageUrl: Scalars['String']['output'];
  kind: PhotoReviewKind;
  labels: Array<PhotoLabel>;
  messageId?: Maybe<Scalars['ID']['output']>;
  ownerRejections: Scalars['Int']['output'];
  photoId?: Maybe<Scalars['ID']['output']>;
  priority: ModerationPriority;
  provider: Scalars['String']['output'];
  reason?: Maybe<Scalars['String']['output']>;
  reviewedAt?: Maybe<Scalars['DateTime']['output']>;
  reviewedBy?: Maybe<Scalars['ID']['output']>;
  status: PhotoReviewStatus;
  topConfidence?: Maybe<Scalars['Float']['output']>;
  userId: Scalars['ID']['output'];
  videoId?: Maybe<Scalars['ID']['output']>;
};

/** Profile photo, chat photo or profile video (MOD-11, MOD-71) */
export type PhotoReviewKind =
  | 'CHAT'
  | 'PROFILE'
  | 'VIDEO';

/** Screening state of a photo (MOD-3..6) */
export type PhotoReviewStatus =
  | 'APPROVED'
  | 'NEEDS_REVIEW'
  | 'REJECTED'
  | 'SCREENING';

export type Place = {
  __typename?: 'Place';
  countryCode: Scalars['String']['output'];
  countryName: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type PresignedUpload = {
  __typename?: 'PresignedUpload';
  expiresAt: Scalars['DateTime']['output'];
  expiresIn: Scalars['Int']['output'];
  file: File;
  uploadUrl: Scalars['String']['output'];
};

export type ProfileInput = {
  userId: Scalars['ID']['input'];
};

export type ProfileOutput = {
  __typename?: 'ProfileOutput';
  profile: PublicProfile;
};

export type ProfilePromptAnswer = {
  __typename?: 'ProfilePromptAnswer';
  answer: Scalars['String']['output'];
  key: Scalars['String']['output'];
};

export type ProfilePromptInput = {
  answer: Scalars['String']['input'];
  key: Scalars['String']['input'];
};

export type ProfileVideo = {
  __typename?: 'ProfileVideo';
  contentType: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  durationMs: Scalars['Int']['output'];
  height: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  moderationStatus: PhotoModerationStatus;
  rejectionReason?: Maybe<Scalars['String']['output']>;
  sizeBytes: Scalars['Int']['output'];
  url: Scalars['String']['output'];
  width: Scalars['Int']['output'];
};

export type PromoCode = {
  __typename?: 'PromoCode';
  active: Scalars['Boolean']['output'];
  code: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  durationDays: Scalars['Int']['output'];
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['String']['output'];
  maxRedemptions?: Maybe<Scalars['Int']['output']>;
  note?: Maybe<Scalars['String']['output']>;
  plan: SubscriptionTier;
  redeemedCount: Scalars['Int']['output'];
};

export type PublicProfile = {
  __typename?: 'PublicProfile';
  age?: Maybe<Scalars['Int']['output']>;
  bio?: Maybe<Scalars['String']['output']>;
  company?: Maybe<Scalars['String']['output']>;
  diet?: Maybe<Diet>;
  distanceKm?: Maybe<Scalars['Int']['output']>;
  drinking?: Maybe<Drinking>;
  firstName?: Maybe<Scalars['String']['output']>;
  gender?: Maybe<Gender>;
  heightCm?: Maybe<Scalars['Int']['output']>;
  interests: Array<Scalars['String']['output']>;
  jobTitle?: Maybe<Scalars['String']['output']>;
  lookingFor?: Maybe<LookingFor>;
  passportPlace?: Maybe<Place>;
  pets?: Maybe<Pets>;
  photos: Array<Photo>;
  prompts: Array<ProfilePromptAnswer>;
  recentlyActive: Scalars['Boolean']['output'];
  religion?: Maybe<Religion>;
  school?: Maybe<Scalars['String']['output']>;
  smoking?: Maybe<Smoking>;
  spotify?: Maybe<PublicSpotify>;
  userId: Scalars['ID']['output'];
  verified: Scalars['Boolean']['output'];
  video?: Maybe<ProfileVideo>;
  workout?: Maybe<Workout>;
  zodiac?: Maybe<Zodiac>;
};

export type PublicSpotify = {
  __typename?: 'PublicSpotify';
  anthem?: Maybe<SpotifyTrack>;
  topArtists: Array<SpotifyArtist>;
};

export type Query = {
  __typename?: 'Query';
  activeCall: ActiveCallOutput;
  adminAccounts: AdminAccountsOutput;
  adminAppConfig: AdminAppConfigOutput;
  adminAppealQueue: AdminAppealQueueOutput;
  adminAuditLog: AdminAuditLogOutput;
  adminBanEntries: AdminBanEntriesOutput;
  adminCampaign: AdminCampaignOutput;
  adminCampaignAudience: AdminCampaignAudienceOutput;
  adminCampaignPreview: AdminCampaignPreviewOutput;
  adminCampaigns: AdminCampaignsOutput;
  adminFlagQueue: AdminFlagQueueOutput;
  adminMe: AdminMeOutput;
  adminMetrics: AdminMetricsOutput;
  adminModerationActions: AdminModerationActionsOutput;
  adminModerationQueueCounts: AdminModerationQueueCountsOutput;
  adminPhotoQueue: AdminPhotoQueueOutput;
  adminPromoCodes: AdminPromoCodesOutput;
  adminReport: AdminReportOutput;
  adminReportQueue: AdminReportQueueOutput;
  adminSupportRequests: AdminSupportRequestsOutput;
  adminUser: AdminUserOutput;
  adminUsers: AdminUsersOutput;
  adminVerificationQueue: AdminVerificationQueueOutput;
  appStatus: AppStatusOutput;
  consumableProducts: ConsumableProductsOutput;
  contactBlockConfig: ContactBlockConfigOutput;
  contactBlocks: ContactBlocksOutput;
  conversation: ConversationOutput;
  conversations: ConversationsOutput;
  discoveryDeck: DiscoveryDeckOutput;
  exploreDeck: ExploreDeckOutput;
  /** GraphQL health check */
  gqlHealth: Scalars['String']['output'];
  icebreakers: IcebreakersOutput;
  legalDocument: LegalDocumentOutput;
  legalDocumentVersions: LegalDocumentVersionsOutput;
  likesYou: LikesYouOutput;
  marketingEmailConsent: MarketingEmailConsentOutput;
  match: MatchOutput;
  matches: MatchesOutput;
  me: MeOutput;
  messages: MessagesOutput;
  myBalances: MyBalancesOutput;
  myBoost: MyBoostOutput;
  myCardPreview: MyCardPreviewOutput;
  myConnectedAccounts: MyConnectedAccountsOutput;
  myDataExport: MyDataExportOutput;
  myDiscoverySettings: MyDiscoverySettingsOutput;
  myIdentities: MyIdentitiesOutput;
  myInvite: MyInviteOutput;
  myModerationNotices: MyModerationNoticesOutput;
  myPassport: MyPassportOutput;
  myPhotos: MyPhotosOutput;
  myProfile: MyProfileOutput;
  mySessions: MySessionsOutput;
  mySubscription: MySubscriptionOutput;
  myVerification: MyVerificationOutput;
  myVideo: MyVideoOutput;
  notificationPreferences: NotificationPreferencesOutput;
  phoneCountries: PhoneCountriesOutput;
  profile: ProfileOutput;
  reportableContacts: ReportableContactsOutput;
  searchGifs: SearchGifsOutput;
  searchPlaces: SearchPlacesOutput;
  searchSpotifyTracks: SearchSpotifyTracksOutput;
  sentLikes: SentLikesOutput;
  spotifyTopTracks: SpotifyTopTracksOutput;
  subscriptionProducts: SubscriptionProductsOutput;
  swipeLimits: SwipeLimitsOutput;
  topPicks: TopPicksOutput;
  trendingGifs: TrendingGifsOutput;
  unreadSummary: UnreadSummaryOutput;
  unseenMatches: UnseenMatchesOutput;
};


export type QueryAdminAppealQueueArgs = {
  input: AdminAppealQueueInput;
};


export type QueryAdminAuditLogArgs = {
  input: AdminAuditLogInput;
};


export type QueryAdminBanEntriesArgs = {
  input: AdminBanEntriesInput;
};


export type QueryAdminCampaignArgs = {
  input: AdminCampaignInput;
};


export type QueryAdminCampaignAudienceArgs = {
  input: AdminCampaignAudienceInput;
};


export type QueryAdminCampaignPreviewArgs = {
  input: AdminCampaignPreviewInput;
};


export type QueryAdminCampaignsArgs = {
  input: AdminCampaignsInput;
};


export type QueryAdminFlagQueueArgs = {
  input: AdminFlagQueueInput;
};


export type QueryAdminMetricsArgs = {
  input: AdminMetricsInput;
};


export type QueryAdminModerationActionsArgs = {
  input: AdminModerationActionsInput;
};


export type QueryAdminPhotoQueueArgs = {
  input: AdminPhotoQueueInput;
};


export type QueryAdminReportArgs = {
  input: AdminReportInput;
};


export type QueryAdminReportQueueArgs = {
  input: AdminReportQueueInput;
};


export type QueryAdminSupportRequestsArgs = {
  input: AdminSupportRequestsInput;
};


export type QueryAdminUserArgs = {
  input: AdminUserInput;
};


export type QueryAdminUsersArgs = {
  input: AdminUsersInput;
};


export type QueryAdminVerificationQueueArgs = {
  input: AdminVerificationQueueInput;
};


export type QueryAppStatusArgs = {
  platform: DevicePlatform;
  version: Scalars['String']['input'];
};


export type QueryConversationArgs = {
  input: ConversationInput;
};


export type QueryConversationsArgs = {
  input: ConversationsInput;
};


export type QueryDiscoveryDeckArgs = {
  input: DiscoveryDeckInput;
};


export type QueryExploreDeckArgs = {
  input: ExploreDeckInput;
};


export type QueryIcebreakersArgs = {
  input: IcebreakersInput;
};


export type QueryLegalDocumentArgs = {
  input: LegalDocumentInput;
};


export type QueryLikesYouArgs = {
  input: LikesYouInput;
};


export type QueryMatchArgs = {
  input: MatchInput;
};


export type QueryMatchesArgs = {
  input: MatchesInput;
};


export type QueryMessagesArgs = {
  input: MessagesInput;
};


export type QueryProfileArgs = {
  input: ProfileInput;
};


export type QuerySearchGifsArgs = {
  input: SearchGifsInput;
};


export type QuerySearchPlacesArgs = {
  input: SearchPlacesInput;
};


export type QuerySearchSpotifyTracksArgs = {
  input: SearchSpotifyTracksInput;
};


export type QuerySentLikesArgs = {
  input: SentLikesInput;
};


export type QueryTrendingGifsArgs = {
  input: TrendingGifsInput;
};

export type QueueClaim = {
  __typename?: 'QueueClaim';
  claimedAt: Scalars['DateTime']['output'];
  expiresAt: Scalars['DateTime']['output'];
  itemId: Scalars['ID']['output'];
  itemType: QueueItemType;
  moderatorId: Scalars['ID']['output'];
  moderatorName: Scalars['String']['output'];
};

/** Moderator queue item a claim holds (MOD-12) */
export type QueueItemType =
  | 'PHOTO'
  | 'REPORT'
  | 'VERIFICATION';

export type RedeemPromoCodeInput = {
  code: Scalars['String']['input'];
};

export type RedeemPromoCodeOutput = {
  __typename?: 'RedeemPromoCodeOutput';
  subscription: MySubscription;
};

export type RefreshSessionInput = {
  deviceId: Scalars['String']['input'];
  refreshToken: Scalars['String']['input'];
};

export type RefreshSessionOutput = {
  __typename?: 'RefreshSessionOutput';
  session: AuthPayload;
};

export type RegisterPushTokenInput = {
  deviceId: Scalars['String']['input'];
  platform: DevicePlatform;
  token: Scalars['String']['input'];
};

export type RegisterPushTokenOutput = {
  __typename?: 'RegisterPushTokenOutput';
  ok: Scalars['Boolean']['output'];
};

export { Religion };

export type RemoveAllContactBlocksOutput = {
  __typename?: 'RemoveAllContactBlocksOutput';
  ok: Scalars['Boolean']['output'];
};

export type ReorderPhotosInput = {
  photoIds: Array<Scalars['ID']['input']>;
};

export type ReorderPhotosOutput = {
  __typename?: 'ReorderPhotosOutput';
  photos: Array<Photo>;
};

/** Where a report was filed from (SAF-9) */
export type ReportContext =
  | 'CHAT'
  | 'MATCH'
  | 'PAST_CONTACT'
  | 'PROFILE';

/** Dismiss a report or act on its target (MOD-15) */
export type ReportDecision =
  | 'ACTION'
  | 'DISMISS';

export type ReportDetail = {
  __typename?: 'ReportDetail';
  claim?: Maybe<QueueClaim>;
  context: ReportContext;
  conversationId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  details?: Maybe<Scalars['String']['output']>;
  evidence: Array<ReportEvidenceView>;
  id: Scalars['ID']['output'];
  lowTrust: Scalars['Boolean']['output'];
  priority: ModerationPriority;
  reasons: Array<ReportReason>;
  reportedId: Scalars['ID']['output'];
  reporterFirstName?: Maybe<Scalars['String']['output']>;
  reporterId: Scalars['ID']['output'];
  resolution?: Maybe<ReportResolution>;
  resolvedAt?: Maybe<Scalars['DateTime']['output']>;
  resolvedBy?: Maybe<Scalars['ID']['output']>;
  status: ReportStatus;
  targetActions: Array<ModerationAction>;
  targetAutoHidden: Scalars['Boolean']['output'];
  targetFirstName?: Maybe<Scalars['String']['output']>;
  targetOpenReports: Scalars['Int']['output'];
  targetReports: Array<ReportQueueItem>;
  targetStatus: Scalars['String']['output'];
};

export type ReportEvidenceView = {
  __typename?: 'ReportEvidenceView';
  chatPhotos: Array<EvidencePhoto>;
  chatSnapshot?: Maybe<Scalars['JSON']['output']>;
  chatVoices: Array<EvidencePhoto>;
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  photos: Array<EvidencePhoto>;
  profileSnapshot?: Maybe<Scalars['JSON']['output']>;
};

export type ReportQueueItem = {
  __typename?: 'ReportQueueItem';
  claim?: Maybe<QueueClaim>;
  context: ReportContext;
  conversationId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  details?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  lowTrust: Scalars['Boolean']['output'];
  priority: ModerationPriority;
  reasons: Array<ReportReason>;
  reportedId: Scalars['ID']['output'];
  reporterId: Scalars['ID']['output'];
  resolution?: Maybe<ReportResolution>;
  resolvedAt?: Maybe<Scalars['DateTime']['output']>;
  resolvedBy?: Maybe<Scalars['ID']['output']>;
  status: ReportStatus;
  targetAutoHidden: Scalars['Boolean']['output'];
  targetFirstName?: Maybe<Scalars['String']['output']>;
  targetOpenReports: Scalars['Int']['output'];
  targetStatus: Scalars['String']['output'];
};

/** Why a member is reported (safety.md Reasons) */
export type ReportReason =
  | 'FAKE_PROFILE'
  | 'HARASSMENT'
  | 'INAPPROPRIATE_MESSAGES'
  | 'INAPPROPRIATE_PHOTOS'
  | 'OFFLINE_BEHAVIOR'
  | 'OTHER'
  | 'SPAM_SCAM'
  | 'UNDERAGE';

/** How moderation closed a report (MOD-15) */
export type ReportResolution =
  | 'BAN'
  | 'CLEAR_CONTENT'
  | 'NOT_A_VIOLATION'
  | 'NO_ACTION'
  | 'RESTORE'
  | 'SUSPEND'
  | 'WARN';

/** Moderation state of a report */
export type ReportStatus =
  | 'ACTIONED'
  | 'DISMISSED'
  | 'IN_REVIEW'
  | 'OPEN';

export type ReportStatusCount = {
  __typename?: 'ReportStatusCount';
  count: Scalars['Int']['output'];
  status: ReportStatus;
};

export type ReportUserInput = {
  context: ReportContext;
  conversationId?: InputMaybe<Scalars['ID']['input']>;
  details?: InputMaybe<Scalars['String']['input']>;
  reason: ReportReason;
  userId: Scalars['ID']['input'];
};

export type ReportUserOutput = {
  __typename?: 'ReportUserOutput';
  ok: Scalars['Boolean']['output'];
};

export type ReportableContact = {
  __typename?: 'ReportableContact';
  endedAt: Scalars['DateTime']['output'];
  firstName?: Maybe<Scalars['String']['output']>;
  matchId: Scalars['ID']['output'];
  matchedAt: Scalars['DateTime']['output'];
  photo?: Maybe<Photo>;
  userId: Scalars['ID']['output'];
};

export type ReportableContactsOutput = {
  __typename?: 'ReportableContactsOutput';
  contacts: Array<ReportableContact>;
};

export type RequestDataExportOutput = {
  __typename?: 'RequestDataExportOutput';
  dataExport: DataExport;
};

export type RequestEmailChangeInput = {
  locale?: InputMaybe<Locale>;
  newEmail: Scalars['String']['input'];
};

export type RequestEmailChangeOutput = {
  __typename?: 'RequestEmailChangeOutput';
  request: ContactChangeRequest;
};

export type RequestEmailOtpInput = {
  email: Scalars['String']['input'];
  locale?: Scalars['String']['input'];
};

export type RequestEmailOtpOutput = {
  __typename?: 'RequestEmailOtpOutput';
  challenge: OtpChallenge;
};

export type RequestPhoneChangeInput = {
  country?: InputMaybe<Scalars['String']['input']>;
  locale?: InputMaybe<Locale>;
  newPhone: Scalars['String']['input'];
};

export type RequestPhoneChangeOutput = {
  __typename?: 'RequestPhoneChangeOutput';
  request: ContactChangeRequest;
};

export type RequestPhoneOtpInput = {
  country?: InputMaybe<Scalars['String']['input']>;
  locale?: Scalars['String']['input'];
  phone: Scalars['String']['input'];
};

export type RequestPhoneOtpOutput = {
  __typename?: 'RequestPhoneOtpOutput';
  challenge: OtpChallenge;
};

export type RestoreAccountInput = {
  device: DeviceInput;
  restoreToken: Scalars['String']['input'];
};

export type RestoreAccountOutput = {
  __typename?: 'RestoreAccountOutput';
  session: AuthPayload;
};

export type RestorePurchasesInput = {
  purchaseTokens?: InputMaybe<Array<Scalars['String']['input']>>;
  signedTransactions?: InputMaybe<Array<Scalars['String']['input']>>;
  store: SubscriptionStore;
};

export type RestorePurchasesOutput = {
  __typename?: 'RestorePurchasesOutput';
  subscription: MySubscription;
};

export type ResumeProfileOutput = {
  __typename?: 'ResumeProfileOutput';
  profile: MyProfile;
};

export type RevokeSessionInput = {
  id: Scalars['String']['input'];
};

export type RevokeSessionOutput = {
  __typename?: 'RevokeSessionOutput';
  ok: Scalars['Boolean']['output'];
};

export type RewindOutput = {
  __typename?: 'RewindOutput';
  limits: SwipeLimits;
  swipe: Swipe;
};

/** Admin account roles */
export type RoleName =
  | 'ADMIN'
  | 'MODERATOR';

export type SanctionInput = {
  days?: InputMaybe<Scalars['Int']['input']>;
  field?: InputMaybe<ClearableField>;
  reason: Scalars['String']['input'];
  type: ModerationActionType;
};

export type SearchGifsInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  locale?: InputMaybe<Scalars['String']['input']>;
  query: Scalars['String']['input'];
};

export type SearchGifsOutput = {
  __typename?: 'SearchGifsOutput';
  data: Array<Gif>;
  pageInfo: PageInfo;
};

export type SearchPlacesInput = {
  first?: Scalars['Int']['input'];
  query: Scalars['String']['input'];
};

export type SearchPlacesOutput = {
  __typename?: 'SearchPlacesOutput';
  places: Array<Place>;
};

export type SearchSpotifyTracksInput = {
  query: Scalars['String']['input'];
};

export type SearchSpotifyTracksOutput = {
  __typename?: 'SearchSpotifyTracksOutput';
  tracks: Array<SpotifyTrack>;
};

export type SendMessageInput = {
  clientMessageId: Scalars['String']['input'];
  confirmed?: InputMaybe<Scalars['Boolean']['input']>;
  conversationId: Scalars['ID']['input'];
  gifId?: InputMaybe<Scalars['String']['input']>;
  photoUploadId?: InputMaybe<Scalars['ID']['input']>;
  text?: InputMaybe<Scalars['String']['input']>;
  voiceDurationMs?: InputMaybe<Scalars['Int']['input']>;
  voiceUploadId?: InputMaybe<Scalars['ID']['input']>;
  voiceWaveform?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type SendMessageOutput = {
  __typename?: 'SendMessageOutput';
  message: ChatMessage;
};

export type SentLike = {
  __typename?: 'SentLike';
  isSuperLike: Scalars['Boolean']['output'];
  likedAt: Scalars['DateTime']['output'];
  profile: PublicProfile;
};

export type SentLikesInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type SentLikesOutput = {
  __typename?: 'SentLikesOutput';
  data: Array<SentLike>;
  pageInfo: PageInfo;
};

export type SetMarketingEmailOptInInput = {
  optIn: Scalars['Boolean']['input'];
  source: MemberConsentSource;
};

export type SetMarketingEmailOptInOutput = {
  __typename?: 'SetMarketingEmailOptInOutput';
  consent: MarketingEmailConsent;
};

export type SetPassportLocationInput = {
  lat?: InputMaybe<Scalars['Float']['input']>;
  lng?: InputMaybe<Scalars['Float']['input']>;
  placeId?: InputMaybe<Scalars['ID']['input']>;
};

export type SetPassportLocationOutput = {
  __typename?: 'SetPassportLocationOutput';
  passport: PassportStatus;
};

export type SetSpotifyAnthemInput = {
  trackId?: InputMaybe<Scalars['String']['input']>;
};

export type SetSpotifyAnthemOutput = {
  __typename?: 'SetSpotifyAnthemOutput';
  spotify: MySpotify;
};

export type SetTypingInput = {
  conversationId: Scalars['ID']['input'];
  isTyping: Scalars['Boolean']['input'];
};

export type SetTypingOutput = {
  __typename?: 'SetTypingOutput';
  ok: Scalars['Boolean']['output'];
};

export type SetVideoCallsInput = {
  conversationId: Scalars['ID']['input'];
  enabled: Scalars['Boolean']['input'];
};

export type SetVideoCallsOutput = {
  __typename?: 'SetVideoCallsOutput';
  videoCalls: VideoCallSettings;
};

export type SignInWithAppleInput = {
  authorizationCode?: InputMaybe<Scalars['String']['input']>;
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
  fullName?: InputMaybe<AppleFullNameInput>;
  identityToken: Scalars['String']['input'];
  rawNonce: Scalars['String']['input'];
};

export type SignInWithAppleOutput = {
  __typename?: 'SignInWithAppleOutput';
  session: AuthPayload;
};

export type SignInWithFacebookInput = {
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
  kind: FacebookTokenKind;
  nonce?: InputMaybe<Scalars['String']['input']>;
  token: Scalars['String']['input'];
};

export type SignInWithFacebookOutput = {
  __typename?: 'SignInWithFacebookOutput';
  session: AuthPayload;
};

export type SignInWithGoogleInput = {
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
  idToken: Scalars['String']['input'];
};

export type SignInWithGoogleOutput = {
  __typename?: 'SignInWithGoogleOutput';
  session: AuthPayload;
};

export type SignOutEverywhereOutput = {
  __typename?: 'SignOutEverywhereOutput';
  ok: Scalars['Boolean']['output'];
};

export type SignOutOutput = {
  __typename?: 'SignOutOutput';
  ok: Scalars['Boolean']['output'];
};

export { Smoking };

export type SpotifyArtist = {
  __typename?: 'SpotifyArtist';
  id: Scalars['ID']['output'];
  imageUrl?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  spotifyUrl: Scalars['String']['output'];
};

export type SpotifyTopTracksOutput = {
  __typename?: 'SpotifyTopTracksOutput';
  tracks: Array<SpotifyTrack>;
};

export type SpotifyTrack = {
  __typename?: 'SpotifyTrack';
  artists: Array<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  imageUrl?: Maybe<Scalars['String']['output']>;
  previewUrl?: Maybe<Scalars['String']['output']>;
  spotifyUrl: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type StartCallInput = {
  conversationId: Scalars['ID']['input'];
};

export type StartCallOutput = {
  __typename?: 'StartCallOutput';
  call: Call;
};

export type StartVerificationOutput = {
  __typename?: 'StartVerificationOutput';
  request: VerificationStart;
};

export type SubmitBanAppealInput = {
  appealToken: Scalars['String']['input'];
  locale?: InputMaybe<Scalars['String']['input']>;
  message: Scalars['String']['input'];
};

export type SubmitBanAppealOutput = {
  __typename?: 'SubmitBanAppealOutput';
  appeal: BanAppeal;
};

export type SubmitSupportRequestInput = {
  appVersion?: InputMaybe<Scalars['String']['input']>;
  attachmentFileId?: InputMaybe<Scalars['ID']['input']>;
  category: SupportCategory;
  email?: InputMaybe<Scalars['String']['input']>;
  locale?: InputMaybe<Scalars['String']['input']>;
  message: Scalars['String']['input'];
  platform?: InputMaybe<DevicePlatform>;
};

export type SubmitSupportRequestOutput = {
  __typename?: 'SubmitSupportRequestOutput';
  request: SupportRequest;
};

export type SubmitVerificationInput = {
  requestId: Scalars['ID']['input'];
};

export type SubmitVerificationOutput = {
  __typename?: 'SubmitVerificationOutput';
  verification: MyVerification;
};

export type Subscription = {
  __typename?: 'Subscription';
  callChanged: CallChangedOutput;
  conversationRead: ConversationReadOutput;
  matchCreated: MatchCreatedOutput;
  matchRemoved: MatchRemovedOutput;
  messageAdded: MessageAddedOutput;
  messageUnsent: MessageUnsentOutput;
  typingChanged: TypingChangedOutput;
};


export type SubscriptionConversationReadArgs = {
  input: ConversationReadInput;
};


export type SubscriptionMessageAddedArgs = {
  input: MessageAddedInput;
};


export type SubscriptionMessageUnsentArgs = {
  input: MessageUnsentInput;
};


export type SubscriptionTypingChangedArgs = {
  input: TypingChangedInput;
};

export type SubscriptionProduct = {
  __typename?: 'SubscriptionProduct';
  periodMonths: Scalars['Int']['output'];
  plan: SubscriptionTier;
  productId: Scalars['String']['output'];
};

export type SubscriptionProductsOutput = {
  __typename?: 'SubscriptionProductsOutput';
  products: Array<SubscriptionProduct>;
};

export { SubscriptionStore };

export { SubscriptionTier };

/** Topic of a support request */
export type SupportCategory =
  | 'ACCOUNT'
  | 'BILLING'
  | 'BUG'
  | 'FEEDBACK'
  | 'OTHER'
  | 'SAFETY';

export type SupportRequest = {
  __typename?: 'SupportRequest';
  accountEmail?: Maybe<Scalars['String']['output']>;
  adminNote?: Maybe<Scalars['String']['output']>;
  appVersion?: Maybe<Scalars['String']['output']>;
  attachmentUrl?: Maybe<Scalars['String']['output']>;
  category: SupportCategory;
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  locale?: Maybe<Scalars['String']['output']>;
  memberFirstName?: Maybe<Scalars['String']['output']>;
  message: Scalars['String']['output'];
  platform?: Maybe<Scalars['String']['output']>;
  status: SupportRequestStatus;
  userId?: Maybe<Scalars['String']['output']>;
};

/** Support request status */
export type SupportRequestStatus =
  | 'CLOSED'
  | 'OPEN';

export type Swipe = {
  __typename?: 'Swipe';
  action: SwipeAction;
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  targetId: Scalars['ID']['output'];
};

export { SwipeAction };

export type SwipeInput = {
  action: SwipeAction;
  targetId: Scalars['ID']['input'];
};

export type SwipeLimits = {
  __typename?: 'SwipeLimits';
  canRewind: Scalars['Boolean']['output'];
  likesRemaining?: Maybe<Scalars['Int']['output']>;
  likesResetAt?: Maybe<Scalars['DateTime']['output']>;
  superLikesBalance: Scalars['Int']['output'];
  superLikesRemaining?: Maybe<Scalars['Int']['output']>;
  superLikesResetAt: Scalars['DateTime']['output'];
};

export type SwipeLimitsOutput = {
  __typename?: 'SwipeLimitsOutput';
  limits: SwipeLimits;
};

export type SwipeMatch = {
  __typename?: 'SwipeMatch';
  canExtend: Scalars['Boolean']['output'];
  conversationId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  isSuperLike: Scalars['Boolean']['output'];
  matchId: Scalars['ID']['output'];
  other: PublicProfile;
};

export type SwipeOutput = {
  __typename?: 'SwipeOutput';
  limits: SwipeLimits;
  match?: Maybe<SwipeMatch>;
  swipe: Swipe;
};

export type SyncContactBlocksInput = {
  hashes: Array<ContactHashInput>;
  pepperVersion: Scalars['String']['input'];
};

export type SyncContactBlocksOutput = {
  __typename?: 'SyncContactBlocksOutput';
  summary: ContactBlockSummary;
};

export type TopPicksOutput = {
  __typename?: 'TopPicksOutput';
  cards: Array<DeckCard>;
  locked: Array<LikePreview>;
  paused: Scalars['Boolean']['output'];
  refreshesAt: Scalars['DateTime']['output'];
  total: Scalars['Int']['output'];
  unlocked: Scalars['Boolean']['output'];
};

export type TrendingGifsInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type TrendingGifsOutput = {
  __typename?: 'TrendingGifsOutput';
  data: Array<Gif>;
  pageInfo: PageInfo;
};

export type TypingChangedInput = {
  conversationId: Scalars['ID']['input'];
};

export type TypingChangedOutput = {
  __typename?: 'TypingChangedOutput';
  conversationId: Scalars['ID']['output'];
  isTyping: Scalars['Boolean']['output'];
  userId: Scalars['ID']['output'];
};

export type UnlinkIdentityInput = {
  id: Scalars['String']['input'];
};

export type UnlinkIdentityOutput = {
  __typename?: 'UnlinkIdentityOutput';
  ok: Scalars['Boolean']['output'];
};

export type UnmatchInput = {
  matchId: Scalars['ID']['input'];
};

export type UnmatchOutput = {
  __typename?: 'UnmatchOutput';
  ok: Scalars['Boolean']['output'];
};

export type UnreadSummaryOutput = {
  __typename?: 'UnreadSummaryOutput';
  conversations: Scalars['Int']['output'];
  messages: Scalars['Int']['output'];
};

export type UnregisterPushTokenInput = {
  token: Scalars['String']['input'];
};

export type UnregisterPushTokenOutput = {
  __typename?: 'UnregisterPushTokenOutput';
  ok: Scalars['Boolean']['output'];
};

export type UnseenMatchesOutput = {
  __typename?: 'UnseenMatchesOutput';
  matches: Array<Match>;
};

export type UnsendMessageInput = {
  messageId: Scalars['ID']['input'];
};

export type UnsendMessageOutput = {
  __typename?: 'UnsendMessageOutput';
  message: ChatMessage;
};

export type UnsubscribeMarketingEmailInput = {
  token: Scalars['String']['input'];
};

export type UnsubscribeMarketingEmailOutput = {
  __typename?: 'UnsubscribeMarketingEmailOutput';
  ok: Scalars['Boolean']['output'];
};

export type UpdateDiscoverySettingsInput = {
  ageMax?: InputMaybe<Scalars['Int']['input']>;
  ageMin?: InputMaybe<Scalars['Int']['input']>;
  maxDistanceKm?: InputMaybe<Scalars['Int']['input']>;
  showGenders?: InputMaybe<Array<Gender>>;
  widenWhenEmpty?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateDiscoverySettingsOutput = {
  __typename?: 'UpdateDiscoverySettingsOutput';
  settings: DiscoverySettings;
};

export type UpdateLocaleInput = {
  locale: Locale;
};

export type UpdateLocaleOutput = {
  __typename?: 'UpdateLocaleOutput';
  me: Me;
};

export type UpdateLocationInput = {
  lat: Scalars['Float']['input'];
  lng: Scalars['Float']['input'];
  timeZone?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateLocationOutput = {
  __typename?: 'UpdateLocationOutput';
  me: Me;
};

export type UpdateNotificationPreferencesInput = {
  accountUpdates?: InputMaybe<Scalars['Boolean']['input']>;
  newMatch?: InputMaybe<Scalars['Boolean']['input']>;
  newMessage?: InputMaybe<Scalars['Boolean']['input']>;
  superLike?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateNotificationPreferencesOutput = {
  __typename?: 'UpdateNotificationPreferencesOutput';
  preferences: NotificationPreferences;
};

export type UpdateOnboardingInput = {
  firstName?: InputMaybe<Scalars['String']['input']>;
  gender?: InputMaybe<Gender>;
  interestedIn?: InputMaybe<Array<Gender>>;
};

export type UpdateOnboardingOutput = {
  __typename?: 'UpdateOnboardingOutput';
  me: Me;
};

export type UpdateProfileInput = {
  bio?: InputMaybe<Scalars['String']['input']>;
  company?: InputMaybe<Scalars['String']['input']>;
  diet?: InputMaybe<Diet>;
  drinking?: InputMaybe<Drinking>;
  heightCm?: InputMaybe<Scalars['Int']['input']>;
  hideAge?: InputMaybe<Scalars['Boolean']['input']>;
  hideDistance?: InputMaybe<Scalars['Boolean']['input']>;
  incognito?: InputMaybe<Scalars['Boolean']['input']>;
  interests?: InputMaybe<Array<Scalars['String']['input']>>;
  jobTitle?: InputMaybe<Scalars['String']['input']>;
  lookingFor?: InputMaybe<LookingFor>;
  pets?: InputMaybe<Pets>;
  prompts?: InputMaybe<Array<ProfilePromptInput>>;
  religion?: InputMaybe<Religion>;
  school?: InputMaybe<Scalars['String']['input']>;
  showGender?: InputMaybe<Scalars['Boolean']['input']>;
  showRecentlyActive?: InputMaybe<Scalars['Boolean']['input']>;
  smoking?: InputMaybe<Smoking>;
  workout?: InputMaybe<Workout>;
  zodiac?: InputMaybe<Zodiac>;
};

export type UpdateProfileOutput = {
  __typename?: 'UpdateProfileOutput';
  profile: MyProfile;
};

/** Automatic safety flag on a member (moderation.md Flags) */
export type UserFlagType =
  | 'AUTO_HIDDEN'
  | 'LIKE_EVERYONE'
  | 'OFFENSIVE_MESSAGES'
  | 'PHOTO_REJECTIONS'
  | 'RATE_LIMITED';

/** Moderator or automatic check (MOD-68) */
export type VerificationMethod =
  | 'AUTOMATIC'
  | 'MANUAL';

export type VerificationPhoto = {
  __typename?: 'VerificationPhoto';
  id: Scalars['ID']['output'];
  url: Scalars['String']['output'];
};

/** Pose a verification selfie must show (MOD-60) */
export type VerificationPose =
  | 'COVER_ONE_EYE'
  | 'HAND_ON_CHIN'
  | 'PEACE_SIGN'
  | 'THUMBS_UP'
  | 'TOUCH_NOSE'
  | 'WAVE';

export type VerificationQueueItem = {
  __typename?: 'VerificationQueueItem';
  claim?: Maybe<QueueClaim>;
  decidedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  method?: Maybe<VerificationMethod>;
  photos: Array<VerificationPhoto>;
  pose: VerificationPose;
  previousRejections: Scalars['Int']['output'];
  provider?: Maybe<Scalars['String']['output']>;
  reason?: Maybe<Scalars['String']['output']>;
  selfieUrl?: Maybe<Scalars['String']['output']>;
  similarity?: Maybe<Scalars['Float']['output']>;
  status: Scalars['String']['output'];
  submittedAt?: Maybe<Scalars['DateTime']['output']>;
  userId: Scalars['ID']['output'];
  userName?: Maybe<Scalars['String']['output']>;
};

export type VerificationStart = {
  __typename?: 'VerificationStart';
  id: Scalars['ID']['output'];
  pose: VerificationPose;
};

export type VerificationUpload = {
  __typename?: 'VerificationUpload';
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type VerifyAppStoreConsumableInput = {
  signedTransaction: Scalars['String']['input'];
};

export type VerifyAppStoreConsumableOutput = {
  __typename?: 'VerifyAppStoreConsumableOutput';
  balances: Balances;
};

export type VerifyAppStorePurchaseInput = {
  signedTransaction: Scalars['String']['input'];
};

export type VerifyAppStorePurchaseOutput = {
  __typename?: 'VerifyAppStorePurchaseOutput';
  subscription: MySubscription;
};

export type VerifyEmailOtpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
};

export type VerifyEmailOtpOutput = {
  __typename?: 'VerifyEmailOtpOutput';
  session: AuthPayload;
};

export type VerifyPhoneOtpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
};

export type VerifyPhoneOtpOutput = {
  __typename?: 'VerifyPhoneOtpOutput';
  session: AuthPayload;
};

export type VerifyPlayConsumableInput = {
  productId: Scalars['String']['input'];
  purchaseToken: Scalars['String']['input'];
};

export type VerifyPlayConsumableOutput = {
  __typename?: 'VerifyPlayConsumableOutput';
  balances: Balances;
};

export type VerifyPlayPurchaseInput = {
  productId: Scalars['String']['input'];
  purchaseToken: Scalars['String']['input'];
};

export type VerifyPlayPurchaseOutput = {
  __typename?: 'VerifyPlayPurchaseOutput';
  subscription: MySubscription;
};

export type VideoCallSettings = {
  __typename?: 'VideoCallSettings';
  mine: Scalars['Boolean']['output'];
  theirs: Scalars['Boolean']['output'];
  unlocked: Scalars['Boolean']['output'];
};

export { Workout };

export { Zodiac };

export type AppStatusQueryVariables = Exact<{
  platform: DevicePlatform;
  version: Scalars['String']['input'];
}>;


export type AppStatusQuery = { __typename?: 'Query', appStatus: { __typename?: 'AppStatusOutput', forceUpdate: boolean, softUpdate: boolean, storeUrl?: string | null, maintenance: { __typename?: 'Maintenance', enabled: boolean, messageEn?: string | null, messageVi?: string | null, endsAt?: string | null } } };

export type LegalDocumentVersionsQueryVariables = Exact<{ [key: string]: never; }>;


export type LegalDocumentVersionsQuery = { __typename?: 'Query', legalDocumentVersions: { __typename?: 'LegalDocumentVersionsOutput', versions: Array<{ __typename?: 'LegalDocumentVersion', type: LegalDocumentType, version?: string | null, publishedAt?: string | null }> } };

export type LegalDocumentQueryVariables = Exact<{
  input: LegalDocumentInput;
}>;


export type LegalDocumentQuery = { __typename?: 'Query', legalDocument: { __typename?: 'LegalDocumentOutput', document?: { __typename?: 'LegalDocument', id: string, type: LegalDocumentType, locale: Locale, version: string, publishedAt: string, content: string } | null } };

export type AuthPayloadFieldsFragment = { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } };

export type RequestEmailOtpMutationVariables = Exact<{
  input: RequestEmailOtpInput;
}>;


export type RequestEmailOtpMutation = { __typename?: 'Mutation', requestEmailOtp: { __typename?: 'RequestEmailOtpOutput', challenge: { __typename?: 'OtpChallenge', challengeId: string, resendAvailableAt: string } } };

export type VerifyEmailOtpMutationVariables = Exact<{
  input: VerifyEmailOtpInput;
}>;


export type VerifyEmailOtpMutation = { __typename?: 'Mutation', verifyEmailOtp: { __typename?: 'VerifyEmailOtpOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type RequestPhoneOtpMutationVariables = Exact<{
  input: RequestPhoneOtpInput;
}>;


export type RequestPhoneOtpMutation = { __typename?: 'Mutation', requestPhoneOtp: { __typename?: 'RequestPhoneOtpOutput', challenge: { __typename?: 'OtpChallenge', challengeId: string, resendAvailableAt: string } } };

export type VerifyPhoneOtpMutationVariables = Exact<{
  input: VerifyPhoneOtpInput;
}>;


export type VerifyPhoneOtpMutation = { __typename?: 'Mutation', verifyPhoneOtp: { __typename?: 'VerifyPhoneOtpOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type PhoneCountriesQueryVariables = Exact<{ [key: string]: never; }>;


export type PhoneCountriesQuery = { __typename?: 'Query', phoneCountries: { __typename?: 'PhoneCountriesOutput', countries: Array<{ __typename?: 'PhoneCountry', code: string, dialCode: string }> } };

export type SignInWithGoogleMutationVariables = Exact<{
  input: SignInWithGoogleInput;
}>;


export type SignInWithGoogleMutation = { __typename?: 'Mutation', signInWithGoogle: { __typename?: 'SignInWithGoogleOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type SignInWithFacebookMutationVariables = Exact<{
  input: SignInWithFacebookInput;
}>;


export type SignInWithFacebookMutation = { __typename?: 'Mutation', signInWithFacebook: { __typename?: 'SignInWithFacebookOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type SignInWithAppleMutationVariables = Exact<{
  input: SignInWithAppleInput;
}>;


export type SignInWithAppleMutation = { __typename?: 'Mutation', signInWithApple: { __typename?: 'SignInWithAppleOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type AcceptConsentMutationVariables = Exact<{
  input: AcceptConsentInput;
}>;


export type AcceptConsentMutation = { __typename?: 'Mutation', acceptConsent: { __typename?: 'AcceptConsentOutput', ok: boolean } };

export type RestoreAccountMutationVariables = Exact<{
  input: RestoreAccountInput;
}>;


export type RestoreAccountMutation = { __typename?: 'Mutation', restoreAccount: { __typename?: 'RestoreAccountOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, isNewUser: boolean, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type SignOutMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutMutation = { __typename?: 'Mutation', signOut: { __typename?: 'SignOutOutput', ok: boolean } };

export type RefreshSessionMutationVariables = Exact<{
  input: RefreshSessionInput;
}>;


export type RefreshSessionMutation = { __typename?: 'Mutation', refreshSession: { __typename?: 'RefreshSessionOutput', session: { __typename?: 'AuthPayload', accessToken: string, refreshToken: string, needsConsent: boolean, user: { __typename?: 'AuthUser', id: string, email?: string | null, name?: string | null, status: MemberStatus } } } };

export type SignOutEverywhereMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutEverywhereMutation = { __typename?: 'Mutation', signOutEverywhere: { __typename?: 'SignOutEverywhereOutput', ok: boolean } };

export type CallFieldsFragment = { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null };

export type CallJoinFieldsFragment = { __typename?: 'CallJoin', provider: string, url?: string | null, token: string, room: string, expiresAt: string };

export type GifFieldsFragment = { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string };

export type VideoCallSettingsFieldsFragment = { __typename?: 'VideoCallSettings', mine: boolean, theirs: boolean, unlocked: boolean };

export type ChatMessageFieldsFragment = { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null };

export type ChatConversationFieldsFragment = { __typename?: 'ChatConversation', id: string, matchId: string, otherUserId: string, lastMessageAt?: string | null, unreadCount: number, otherLastReadMessageId?: string | null, videoCalls: { __typename?: 'VideoCallSettings', mine: boolean, theirs: boolean, unlocked: boolean }, lastMessage?: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } | null };

export type SetVideoCallsMutationVariables = Exact<{
  input: SetVideoCallsInput;
}>;


export type SetVideoCallsMutation = { __typename?: 'Mutation', setVideoCalls: { __typename?: 'SetVideoCallsOutput', videoCalls: { __typename?: 'VideoCallSettings', mine: boolean, theirs: boolean, unlocked: boolean } } };

export type StartCallMutationVariables = Exact<{
  input: StartCallInput;
}>;


export type StartCallMutation = { __typename?: 'Mutation', startCall: { __typename?: 'StartCallOutput', call: { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, join?: { __typename?: 'CallJoin', provider: string, url?: string | null, token: string, room: string, expiresAt: string } | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null } } };

export type AnswerCallMutationVariables = Exact<{
  input: AnswerCallInput;
}>;


export type AnswerCallMutation = { __typename?: 'Mutation', answerCall: { __typename?: 'AnswerCallOutput', call: { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, join?: { __typename?: 'CallJoin', provider: string, url?: string | null, token: string, room: string, expiresAt: string } | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null } } };

export type DeclineCallMutationVariables = Exact<{
  input: DeclineCallInput;
}>;


export type DeclineCallMutation = { __typename?: 'Mutation', declineCall: { __typename?: 'DeclineCallOutput', call: { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null } } };

export type EndCallMutationVariables = Exact<{
  input: EndCallInput;
}>;


export type EndCallMutation = { __typename?: 'Mutation', endCall: { __typename?: 'EndCallOutput', call: { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null } } };

export type KeepCallAliveMutationVariables = Exact<{
  input: KeepCallAliveInput;
}>;


export type KeepCallAliveMutation = { __typename?: 'Mutation', keepCallAlive: { __typename?: 'KeepCallAliveOutput', ok: boolean } };

export type SendMessageMutationVariables = Exact<{
  input: SendMessageInput;
}>;


export type SendMessageMutation = { __typename?: 'Mutation', sendMessage: { __typename?: 'SendMessageOutput', message: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } } };

export type CreateChatPhotoUploadMutationVariables = Exact<{
  input: CreateChatPhotoUploadInput;
}>;


export type CreateChatPhotoUploadMutation = { __typename?: 'Mutation', createChatPhotoUpload: { __typename?: 'CreateChatPhotoUploadOutput', uploadId: string, uploadUrl: string } };

export type CreateChatVoiceUploadMutationVariables = Exact<{
  input: CreateChatVoiceUploadInput;
}>;


export type CreateChatVoiceUploadMutation = { __typename?: 'Mutation', createChatVoiceUpload: { __typename?: 'CreateChatVoiceUploadOutput', uploadId: string, uploadUrl: string } };

export type UnsendMessageMutationVariables = Exact<{
  input: UnsendMessageInput;
}>;


export type UnsendMessageMutation = { __typename?: 'Mutation', unsendMessage: { __typename?: 'UnsendMessageOutput', message: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } } };

export type MarkConversationReadMutationVariables = Exact<{
  input: MarkConversationReadInput;
}>;


export type MarkConversationReadMutation = { __typename?: 'Mutation', markConversationRead: { __typename?: 'MarkConversationReadOutput', receipt: { __typename?: 'ConversationReadReceipt', conversationId: string, userId: string, lastReadMessageId?: string | null } } };

export type SetTypingMutationVariables = Exact<{
  input: SetTypingInput;
}>;


export type SetTypingMutation = { __typename?: 'Mutation', setTyping: { __typename?: 'SetTypingOutput', ok: boolean } };

export type ActiveCallQueryVariables = Exact<{ [key: string]: never; }>;


export type ActiveCallQuery = { __typename?: 'Query', activeCall: { __typename?: 'ActiveCallOutput', call?: { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null } | null } };

export type ConversationsQueryVariables = Exact<{
  input: ConversationsInput;
}>;


export type ConversationsQuery = { __typename?: 'Query', conversations: { __typename?: 'ConversationsOutput', data: Array<{ __typename?: 'ChatConversation', id: string, matchId: string, otherUserId: string, lastMessageAt?: string | null, unreadCount: number, otherLastReadMessageId?: string | null, videoCalls: { __typename?: 'VideoCallSettings', mine: boolean, theirs: boolean, unlocked: boolean }, lastMessage?: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } | null }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } };

export type ConversationQueryVariables = Exact<{
  input: ConversationInput;
}>;


export type ConversationQuery = { __typename?: 'Query', conversation: { __typename?: 'ConversationOutput', conversation: { __typename?: 'ChatConversation', id: string, matchId: string, otherUserId: string, lastMessageAt?: string | null, unreadCount: number, otherLastReadMessageId?: string | null, videoCalls: { __typename?: 'VideoCallSettings', mine: boolean, theirs: boolean, unlocked: boolean }, lastMessage?: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } | null } } };

export type MessagesQueryVariables = Exact<{
  input: MessagesInput;
}>;


export type MessagesQuery = { __typename?: 'Query', messages: { __typename?: 'MessagesOutput', data: Array<{ __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, hasPreviousPage: boolean } } };

export type UnreadSummaryQueryVariables = Exact<{ [key: string]: never; }>;


export type UnreadSummaryQuery = { __typename?: 'Query', unreadSummary: { __typename?: 'UnreadSummaryOutput', conversations: number, messages: number } };

export type IcebreakersQueryVariables = Exact<{
  input: IcebreakersInput;
}>;


export type IcebreakersQuery = { __typename?: 'Query', icebreakers: { __typename?: 'IcebreakersOutput', icebreakers: Array<{ __typename?: 'Icebreaker', key: string, text: string }> } };

export type TrendingGifsQueryVariables = Exact<{
  input: TrendingGifsInput;
}>;


export type TrendingGifsQuery = { __typename?: 'Query', trendingGifs: { __typename?: 'TrendingGifsOutput', data: Array<{ __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } };

export type SearchGifsQueryVariables = Exact<{
  input: SearchGifsInput;
}>;


export type SearchGifsQuery = { __typename?: 'Query', searchGifs: { __typename?: 'SearchGifsOutput', data: Array<{ __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } };

export type CallChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type CallChangedSubscription = { __typename?: 'Subscription', callChanged: { __typename?: 'CallChangedOutput', type: CallEventType, conversationId: string, call?: { __typename?: 'Call', id: string, conversationId: string, callerId: string, calleeId: string, status: CallStatus, endReason?: CallEndReason | null, outgoing: boolean, createdAt: string, answeredAt?: string | null, endedAt?: string | null, durationS?: number | null, other?: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }> } | null } | null, videoCalls?: { __typename?: 'VideoCallSettings', mine: boolean, theirs: boolean, unlocked: boolean } | null } };

export type MessageAddedSubscriptionVariables = Exact<{
  input: MessageAddedInput;
}>;


export type MessageAddedSubscription = { __typename?: 'Subscription', messageAdded: { __typename?: 'MessageAddedOutput', message: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } } };

export type MessageUnsentSubscriptionVariables = Exact<{
  input: MessageUnsentInput;
}>;


export type MessageUnsentSubscription = { __typename?: 'Subscription', messageUnsent: { __typename?: 'MessageUnsentOutput', message: { __typename?: 'ChatMessage', id: string, conversationId: string, clientMessageId: string, senderId: string, kind: MessageKind, text?: string | null, photoUrl?: string | null, voiceUrl?: string | null, voiceDurationMs?: number | null, voiceWaveform: Array<number>, unsentAt?: string | null, unsendableUntil?: string | null, mine: boolean, status?: MessageStatus | null, createdAt: string, gif?: { __typename?: 'Gif', id: string, url: string, stillUrl: string, width: number, height: number, title: string } | null, call?: { __typename?: 'CallLog', id: string, status: CallStatus, durationS?: number | null } | null } } };

export type TypingChangedSubscriptionVariables = Exact<{
  input: TypingChangedInput;
}>;


export type TypingChangedSubscription = { __typename?: 'Subscription', typingChanged: { __typename?: 'TypingChangedOutput', userId: string, isTyping: boolean } };

export type ConversationReadSubscriptionVariables = Exact<{
  input: ConversationReadInput;
}>;


export type ConversationReadSubscription = { __typename?: 'Subscription', conversationRead: { __typename?: 'ConversationReadOutput', receipt: { __typename?: 'ConversationReadReceipt', userId: string, lastReadMessageId?: string | null } } };

export type DeckCardFieldsFragment = { __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, superLikedYou: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null };

export type DiscoveryDeckQueryVariables = Exact<{
  input: DiscoveryDeckInput;
}>;


export type DiscoveryDeckQuery = { __typename?: 'Query', discoveryDeck: { __typename?: 'DiscoveryDeckOutput', exhausted: boolean, paused: boolean, cards: Array<{ __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, superLikedYou: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null }, widened?: { __typename?: 'DeckWidened', distance: boolean, age: boolean } | null } };

export type ExploreDeckQueryVariables = Exact<{
  input: ExploreDeckInput;
}>;


export type ExploreDeckQuery = { __typename?: 'Query', exploreDeck: { __typename?: 'ExploreDeckOutput', exhausted: boolean, paused: boolean, cards: Array<{ __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, superLikedYou: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null }, widened?: { __typename?: 'DeckWidened', distance: boolean, age: boolean } | null } };

export type TopPicksQueryVariables = Exact<{ [key: string]: never; }>;


export type TopPicksQuery = { __typename?: 'Query', topPicks: { __typename?: 'TopPicksOutput', total: number, unlocked: boolean, refreshesAt: string, paused: boolean, cards: Array<{ __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, superLikedYou: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null }>, locked: Array<{ __typename?: 'LikePreview', imageUrl?: string | null }> } };

export type BoostStatusFieldsFragment = { __typename?: 'BoostStatus', remaining: number, monthlyAllowance: number, balance: number, resetsAt?: string | null, active?: { __typename?: 'BoostRun', id: string, startsAt: string, endsAt: string } | null, summary?: { __typename?: 'BoostRun', id: string, views: number, likes: number } | null };

export type MyBoostQueryVariables = Exact<{ [key: string]: never; }>;


export type MyBoostQuery = { __typename?: 'Query', myBoost: { __typename?: 'MyBoostOutput', boost: { __typename?: 'BoostStatus', remaining: number, monthlyAllowance: number, balance: number, resetsAt?: string | null, active?: { __typename?: 'BoostRun', id: string, startsAt: string, endsAt: string } | null, summary?: { __typename?: 'BoostRun', id: string, views: number, likes: number } | null } } };

export type ActivateBoostMutationVariables = Exact<{ [key: string]: never; }>;


export type ActivateBoostMutation = { __typename?: 'Mutation', activateBoost: { __typename?: 'ActivateBoostOutput', boost: { __typename?: 'BoostStatus', remaining: number, monthlyAllowance: number, balance: number, resetsAt?: string | null, active?: { __typename?: 'BoostRun', id: string, startsAt: string, endsAt: string } | null, summary?: { __typename?: 'BoostRun', id: string, views: number, likes: number } | null } } };

export type DismissBoostSummaryMutationVariables = Exact<{
  input: DismissBoostSummaryInput;
}>;


export type DismissBoostSummaryMutation = { __typename?: 'Mutation', dismissBoostSummary: { __typename?: 'DismissBoostSummaryOutput', boost: { __typename?: 'BoostStatus', remaining: number, monthlyAllowance: number, balance: number, resetsAt?: string | null, active?: { __typename?: 'BoostRun', id: string, startsAt: string, endsAt: string } | null, summary?: { __typename?: 'BoostRun', id: string, views: number, likes: number } | null } } };

export type MyCardPreviewQueryVariables = Exact<{ [key: string]: never; }>;


export type MyCardPreviewQuery = { __typename?: 'Query', myCardPreview: { __typename?: 'MyCardPreviewOutput', card: { __typename?: 'DeckCard', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } } };

export type MatchFieldsFragment = { __typename?: 'Match', id: string, createdAt: string, isSuperLike: boolean, isNew: boolean, expiresAt?: string | null, canExtend: boolean, conversationId?: string | null, unreadCount: number, lastMessage?: { __typename?: 'ChatMessage', id: string } | null, other: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } };

export type UnseenMatchesQueryVariables = Exact<{ [key: string]: never; }>;


export type UnseenMatchesQuery = { __typename?: 'Query', unseenMatches: { __typename?: 'UnseenMatchesOutput', matches: Array<{ __typename?: 'Match', id: string, createdAt: string, isSuperLike: boolean, isNew: boolean, expiresAt?: string | null, canExtend: boolean, conversationId?: string | null, unreadCount: number, lastMessage?: { __typename?: 'ChatMessage', id: string } | null, other: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } }> } };

export type MarkMatchSeenMutationVariables = Exact<{
  input: MarkMatchSeenInput;
}>;


export type MarkMatchSeenMutation = { __typename?: 'Mutation', markMatchSeen: { __typename?: 'MarkMatchSeenOutput', ok: boolean } };

export type MatchesQueryVariables = Exact<{
  input: MatchesInput;
}>;


export type MatchesQuery = { __typename?: 'Query', matches: { __typename?: 'MatchesOutput', data: Array<{ __typename?: 'Match', id: string, createdAt: string, isSuperLike: boolean, isNew: boolean, expiresAt?: string | null, canExtend: boolean, conversationId?: string | null, unreadCount: number, lastMessage?: { __typename?: 'ChatMessage', id: string } | null, other: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } };

export type MatchQueryVariables = Exact<{
  input: MatchInput;
}>;


export type MatchQuery = { __typename?: 'Query', match: { __typename?: 'MatchOutput', match: { __typename?: 'Match', id: string, createdAt: string, isSuperLike: boolean, isNew: boolean, expiresAt?: string | null, canExtend: boolean, conversationId?: string | null, unreadCount: number, lastMessage?: { __typename?: 'ChatMessage', id: string } | null, other: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } } } };

export type LikesYouQueryVariables = Exact<{
  input: LikesYouInput;
}>;


export type LikesYouQuery = { __typename?: 'Query', likesYou: { __typename?: 'LikesYouOutput', count: number, unlocked: boolean, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null }, previews: Array<{ __typename?: 'LikePreview', imageUrl?: string | null }>, profiles: Array<{ __typename?: 'LikesYouProfile', isSuperLike: boolean, likedAt: string, profile: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } }> } };

export type ExtendMatchMutationVariables = Exact<{
  input: ExtendMatchInput;
}>;


export type ExtendMatchMutation = { __typename?: 'Mutation', extendMatch: { __typename?: 'ExtendMatchOutput', match: { __typename?: 'Match', id: string, expiresAt?: string | null, canExtend: boolean } } };

export type UnmatchMutationVariables = Exact<{
  input: UnmatchInput;
}>;


export type UnmatchMutation = { __typename?: 'Mutation', unmatch: { __typename?: 'UnmatchOutput', ok: boolean } };

export type MatchCreatedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type MatchCreatedSubscription = { __typename?: 'Subscription', matchCreated: { __typename?: 'MatchCreatedOutput', match: { __typename?: 'Match', id: string, createdAt: string, isSuperLike: boolean, isNew: boolean, expiresAt?: string | null, canExtend: boolean, conversationId?: string | null, unreadCount: number, lastMessage?: { __typename?: 'ChatMessage', id: string } | null, other: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } } } };

export type MatchRemovedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type MatchRemovedSubscription = { __typename?: 'Subscription', matchRemoved: { __typename?: 'MatchRemovedOutput', matchId: string } };

export type SubmitBanAppealMutationVariables = Exact<{
  input: SubmitBanAppealInput;
}>;


export type SubmitBanAppealMutation = { __typename?: 'Mutation', submitBanAppeal: { __typename?: 'SubmitBanAppealOutput', appeal: { __typename?: 'BanAppeal', id: string, status: AppealStatus } } };

export type MyModerationNoticesQueryVariables = Exact<{ [key: string]: never; }>;


export type MyModerationNoticesQuery = { __typename?: 'Query', myModerationNotices: { __typename?: 'MyModerationNoticesOutput', notices: Array<{ __typename?: 'ModerationNotice', id: string, type: ModerationActionType, createdAt: string }> } };

export type AcknowledgeModerationNoticeMutationVariables = Exact<{
  input: AcknowledgeModerationNoticeInput;
}>;


export type AcknowledgeModerationNoticeMutation = { __typename?: 'Mutation', acknowledgeModerationNotice: { __typename?: 'AcknowledgeModerationNoticeOutput', ok: boolean } };

export type MyVerificationFieldsFragment = { __typename?: 'MyVerification', status: MemberVerificationStatus, badge: boolean, verifiedAt?: string | null, reason?: string | null, attemptsLeft: number };

export type MyVerificationQueryVariables = Exact<{ [key: string]: never; }>;


export type MyVerificationQuery = { __typename?: 'Query', myVerification: { __typename?: 'MyVerificationOutput', verification: { __typename?: 'MyVerification', status: MemberVerificationStatus, badge: boolean, verifiedAt?: string | null, reason?: string | null, attemptsLeft: number } } };

export type StartVerificationMutationVariables = Exact<{ [key: string]: never; }>;


export type StartVerificationMutation = { __typename?: 'Mutation', startVerification: { __typename?: 'StartVerificationOutput', request: { __typename?: 'VerificationStart', id: string, pose: VerificationPose } } };

export type CreateVerificationUploadMutationVariables = Exact<{
  input: CreateVerificationUploadInput;
}>;


export type CreateVerificationUploadMutation = { __typename?: 'Mutation', createVerificationUpload: { __typename?: 'CreateVerificationUploadOutput', upload: { __typename?: 'VerificationUpload', uploadId: string, uploadUrl: string } } };

export type SubmitVerificationMutationVariables = Exact<{
  input: SubmitVerificationInput;
}>;


export type SubmitVerificationMutation = { __typename?: 'Mutation', submitVerification: { __typename?: 'SubmitVerificationOutput', verification: { __typename?: 'MyVerification', status: MemberVerificationStatus, badge: boolean, verifiedAt?: string | null, reason?: string | null, attemptsLeft: number } } };

export type RegisterPushTokenMutationVariables = Exact<{
  input: RegisterPushTokenInput;
}>;


export type RegisterPushTokenMutation = { __typename?: 'Mutation', registerPushToken: { __typename?: 'RegisterPushTokenOutput', ok: boolean } };

export type UnregisterPushTokenMutationVariables = Exact<{
  input: UnregisterPushTokenInput;
}>;


export type UnregisterPushTokenMutation = { __typename?: 'Mutation', unregisterPushToken: { __typename?: 'UnregisterPushTokenOutput', ok: boolean } };

export type NotificationPreferencesQueryVariables = Exact<{ [key: string]: never; }>;


export type NotificationPreferencesQuery = { __typename?: 'Query', notificationPreferences: { __typename?: 'NotificationPreferencesOutput', preferences: { __typename?: 'NotificationPreferences', newMatch: boolean, newMessage: boolean, superLike: boolean, accountUpdates: boolean } } };

export type UpdateNotificationPreferencesMutationVariables = Exact<{
  input: UpdateNotificationPreferencesInput;
}>;


export type UpdateNotificationPreferencesMutation = { __typename?: 'Mutation', updateNotificationPreferences: { __typename?: 'UpdateNotificationPreferencesOutput', preferences: { __typename?: 'NotificationPreferences', newMatch: boolean, newMessage: boolean, superLike: boolean, accountUpdates: boolean } } };

export type MarketingEmailConsentQueryVariables = Exact<{ [key: string]: never; }>;


export type MarketingEmailConsentQuery = { __typename?: 'Query', marketingEmailConsent: { __typename?: 'MarketingEmailConsentOutput', consent: { __typename?: 'MarketingEmailConsent', optIn: boolean, changedAt?: string | null } } };

export type SetMarketingEmailOptInMutationVariables = Exact<{
  input: SetMarketingEmailOptInInput;
}>;


export type SetMarketingEmailOptInMutation = { __typename?: 'Mutation', setMarketingEmailOptIn: { __typename?: 'SetMarketingEmailOptInOutput', consent: { __typename?: 'MarketingEmailConsent', optIn: boolean, changedAt?: string | null } } };

export type PhotoFieldsFragment = { __typename?: 'Photo', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus };

export type MyPhotosQueryVariables = Exact<{ [key: string]: never; }>;


export type MyPhotosQuery = { __typename?: 'Query', myPhotos: { __typename?: 'MyPhotosOutput', photos: Array<{ __typename?: 'Photo', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus }> } };

export type CreatePhotoUploadMutationVariables = Exact<{
  input: CreatePhotoUploadInput;
}>;


export type CreatePhotoUploadMutation = { __typename?: 'Mutation', createPhotoUpload: { __typename?: 'CreatePhotoUploadOutput', upload: { __typename?: 'MediaUpload', uploadId: string, uploadUrl: string } } };

export type ConfirmPhotoUploadMutationVariables = Exact<{
  input: ConfirmPhotoUploadInput;
}>;


export type ConfirmPhotoUploadMutation = { __typename?: 'Mutation', confirmPhotoUpload: { __typename?: 'ConfirmPhotoUploadOutput', photo: { __typename?: 'Photo', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus } } };

export type DeletePhotoMutationVariables = Exact<{
  input: DeletePhotoInput;
}>;


export type DeletePhotoMutation = { __typename?: 'Mutation', deletePhoto: { __typename?: 'DeletePhotoOutput', ok: boolean } };

export type ReorderPhotosMutationVariables = Exact<{
  input: ReorderPhotosInput;
}>;


export type ReorderPhotosMutation = { __typename?: 'Mutation', reorderPhotos: { __typename?: 'ReorderPhotosOutput', photos: Array<{ __typename?: 'Photo', id: string, url: string, position: number, width: number, height: number, moderationStatus: PhotoModerationStatus }> } };

export type ProfileVideoFieldsFragment = { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number, contentType: string, sizeBytes: number, moderationStatus: PhotoModerationStatus, rejectionReason?: string | null, createdAt: string };

export type MyVideoQueryVariables = Exact<{ [key: string]: never; }>;


export type MyVideoQuery = { __typename?: 'Query', myVideo: { __typename?: 'MyVideoOutput', video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number, contentType: string, sizeBytes: number, moderationStatus: PhotoModerationStatus, rejectionReason?: string | null, createdAt: string } | null } };

export type CreateVideoUploadMutationVariables = Exact<{
  input: CreateVideoUploadInput;
}>;


export type CreateVideoUploadMutation = { __typename?: 'Mutation', createVideoUpload: { __typename?: 'CreateVideoUploadOutput', upload: { __typename?: 'MediaUpload', uploadId: string, uploadUrl: string, expiresAt: string } } };

export type ConfirmVideoUploadMutationVariables = Exact<{
  input: ConfirmVideoUploadInput;
}>;


export type ConfirmVideoUploadMutation = { __typename?: 'Mutation', confirmVideoUpload: { __typename?: 'ConfirmVideoUploadOutput', video: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number, contentType: string, sizeBytes: number, moderationStatus: PhotoModerationStatus, rejectionReason?: string | null, createdAt: string } } };

export type DeleteVideoMutationVariables = Exact<{ [key: string]: never; }>;


export type DeleteVideoMutation = { __typename?: 'Mutation', deleteVideo: { __typename?: 'DeleteVideoOutput', ok: boolean } };

export type PublicProfileFieldsFragment = { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null };

export type SpotifyTrackFieldsFragment = { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, previewUrl?: string | null, spotifyUrl: string };

export type MySpotifyFieldsFragment = { __typename?: 'MySpotify', displayName?: string | null, connectedAt: string, topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, previewUrl?: string | null, spotifyUrl: string } | null };

export type MyConnectedAccountsQueryVariables = Exact<{ [key: string]: never; }>;


export type MyConnectedAccountsQuery = { __typename?: 'Query', myConnectedAccounts: { __typename?: 'MyConnectedAccountsOutput', spotify?: { __typename?: 'MySpotify', displayName?: string | null, connectedAt: string, topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, previewUrl?: string | null, spotifyUrl: string } | null } | null } };

export type ConnectSpotifyMutationVariables = Exact<{
  input: ConnectSpotifyInput;
}>;


export type ConnectSpotifyMutation = { __typename?: 'Mutation', connectSpotify: { __typename?: 'ConnectSpotifyOutput', url: string } };

export type DisconnectSpotifyMutationVariables = Exact<{ [key: string]: never; }>;


export type DisconnectSpotifyMutation = { __typename?: 'Mutation', disconnectSpotify: { __typename?: 'DisconnectSpotifyOutput', ok: boolean } };

export type SpotifyTopTracksQueryVariables = Exact<{ [key: string]: never; }>;


export type SpotifyTopTracksQuery = { __typename?: 'Query', spotifyTopTracks: { __typename?: 'SpotifyTopTracksOutput', tracks: Array<{ __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, previewUrl?: string | null, spotifyUrl: string }> } };

export type SearchSpotifyTracksQueryVariables = Exact<{
  input: SearchSpotifyTracksInput;
}>;


export type SearchSpotifyTracksQuery = { __typename?: 'Query', searchSpotifyTracks: { __typename?: 'SearchSpotifyTracksOutput', tracks: Array<{ __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, previewUrl?: string | null, spotifyUrl: string }> } };

export type SetSpotifyAnthemMutationVariables = Exact<{
  input: SetSpotifyAnthemInput;
}>;


export type SetSpotifyAnthemMutation = { __typename?: 'Mutation', setSpotifyAnthem: { __typename?: 'SetSpotifyAnthemOutput', spotify: { __typename?: 'MySpotify', displayName?: string | null, connectedAt: string, topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, previewUrl?: string | null, spotifyUrl: string } | null } } };

export type MyProfileFieldsFragment = { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, showGender: boolean, showRecentlyActive: boolean, hideAge: boolean, hideDistance: boolean, canHideAgeDistance: boolean, incognito: boolean, canGoIncognito: boolean, paused: boolean, pausedAt?: string | null, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }> };

export type DiscoverySettingsFieldsFragment = { __typename?: 'DiscoverySettings', maxDistanceKm: number, ageMin: number, ageMax: number, showGenders: Array<Gender>, widenWhenEmpty: boolean };

export type MyProfileQueryVariables = Exact<{ [key: string]: never; }>;


export type MyProfileQuery = { __typename?: 'Query', myProfile: { __typename?: 'MyProfileOutput', profile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, showGender: boolean, showRecentlyActive: boolean, hideAge: boolean, hideDistance: boolean, canHideAgeDistance: boolean, incognito: boolean, canGoIncognito: boolean, paused: boolean, pausedAt?: string | null, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }> } } };

export type UpdateProfileMutationVariables = Exact<{
  input: UpdateProfileInput;
}>;


export type UpdateProfileMutation = { __typename?: 'Mutation', updateProfile: { __typename?: 'UpdateProfileOutput', profile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, showGender: boolean, showRecentlyActive: boolean, hideAge: boolean, hideDistance: boolean, canHideAgeDistance: boolean, incognito: boolean, canGoIncognito: boolean, paused: boolean, pausedAt?: string | null, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }> } } };

export type PauseProfileMutationVariables = Exact<{ [key: string]: never; }>;


export type PauseProfileMutation = { __typename?: 'Mutation', pauseProfile: { __typename?: 'PauseProfileOutput', profile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, showGender: boolean, showRecentlyActive: boolean, hideAge: boolean, hideDistance: boolean, canHideAgeDistance: boolean, incognito: boolean, canGoIncognito: boolean, paused: boolean, pausedAt?: string | null, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }> } } };

export type ResumeProfileMutationVariables = Exact<{ [key: string]: never; }>;


export type ResumeProfileMutation = { __typename?: 'Mutation', resumeProfile: { __typename?: 'ResumeProfileOutput', profile: { __typename?: 'MyProfile', bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, showGender: boolean, showRecentlyActive: boolean, hideAge: boolean, hideDistance: boolean, canHideAgeDistance: boolean, incognito: boolean, canGoIncognito: boolean, paused: boolean, pausedAt?: string | null, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }> } } };

export type MyDiscoverySettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type MyDiscoverySettingsQuery = { __typename?: 'Query', myDiscoverySettings: { __typename?: 'MyDiscoverySettingsOutput', settings: { __typename?: 'DiscoverySettings', maxDistanceKm: number, ageMin: number, ageMax: number, showGenders: Array<Gender>, widenWhenEmpty: boolean } } };

export type UpdateDiscoverySettingsMutationVariables = Exact<{
  input: UpdateDiscoverySettingsInput;
}>;


export type UpdateDiscoverySettingsMutation = { __typename?: 'Mutation', updateDiscoverySettings: { __typename?: 'UpdateDiscoverySettingsOutput', settings: { __typename?: 'DiscoverySettings', maxDistanceKm: number, ageMin: number, ageMax: number, showGenders: Array<Gender>, widenWhenEmpty: boolean } } };

export type ContactBlockConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type ContactBlockConfigQuery = { __typename?: 'Query', contactBlockConfig: { __typename?: 'ContactBlockConfigOutput', pepper: string, pepperVersion: string, maxHashes: number } };

export type ContactBlocksQueryVariables = Exact<{ [key: string]: never; }>;


export type ContactBlocksQuery = { __typename?: 'Query', contactBlocks: { __typename?: 'ContactBlocksOutput', summary: { __typename?: 'ContactBlockSummary', count: number, syncedAt?: string | null, pepperVersion?: string | null } } };

export type SyncContactBlocksMutationVariables = Exact<{
  input: SyncContactBlocksInput;
}>;


export type SyncContactBlocksMutation = { __typename?: 'Mutation', syncContactBlocks: { __typename?: 'SyncContactBlocksOutput', summary: { __typename?: 'ContactBlockSummary', count: number, syncedAt?: string | null, pepperVersion?: string | null } } };

export type RemoveAllContactBlocksMutationVariables = Exact<{ [key: string]: never; }>;


export type RemoveAllContactBlocksMutation = { __typename?: 'Mutation', removeAllContactBlocks: { __typename?: 'RemoveAllContactBlocksOutput', ok: boolean } };

export type BlockUserMutationVariables = Exact<{
  input: BlockUserInput;
}>;


export type BlockUserMutation = { __typename?: 'Mutation', blockUser: { __typename?: 'BlockUserOutput', ok: boolean } };

export type ReportUserMutationVariables = Exact<{
  input: ReportUserInput;
}>;


export type ReportUserMutation = { __typename?: 'Mutation', reportUser: { __typename?: 'ReportUserOutput', ok: boolean } };

export type ReportableContactsQueryVariables = Exact<{ [key: string]: never; }>;


export type ReportableContactsQuery = { __typename?: 'Query', reportableContacts: { __typename?: 'ReportableContactsOutput', contacts: Array<{ __typename?: 'ReportableContact', userId: string, matchId: string, firstName?: string | null, matchedAt: string, endedAt: string, photo?: { __typename?: 'Photo', id: string, url: string } | null }> } };

export type SubscriptionProductsQueryVariables = Exact<{ [key: string]: never; }>;


export type SubscriptionProductsQuery = { __typename?: 'Query', subscriptionProducts: { __typename?: 'SubscriptionProductsOutput', products: Array<{ __typename?: 'SubscriptionProduct', productId: string, plan: SubscriptionTier, periodMonths: number }> } };

export type MySubscriptionQueryVariables = Exact<{ [key: string]: never; }>;


export type MySubscriptionQuery = { __typename?: 'Query', mySubscription: { __typename?: 'MySubscriptionOutput', subscription: { __typename?: 'MySubscription', plan: SubscriptionTier, status?: EntitlementStatus | null, store?: SubscriptionStore | null, expiresAt?: string | null, willRenew: boolean, managementUrl?: string | null, isTrial: boolean, source?: EntitlementSource | null } } };

export type VerifyAppStorePurchaseMutationVariables = Exact<{
  input: VerifyAppStorePurchaseInput;
}>;


export type VerifyAppStorePurchaseMutation = { __typename?: 'Mutation', verifyAppStorePurchase: { __typename?: 'VerifyAppStorePurchaseOutput', subscription: { __typename?: 'MySubscription', plan: SubscriptionTier, status?: EntitlementStatus | null, expiresAt?: string | null } } };

export type VerifyPlayPurchaseMutationVariables = Exact<{
  input: VerifyPlayPurchaseInput;
}>;


export type VerifyPlayPurchaseMutation = { __typename?: 'Mutation', verifyPlayPurchase: { __typename?: 'VerifyPlayPurchaseOutput', subscription: { __typename?: 'MySubscription', plan: SubscriptionTier, status?: EntitlementStatus | null, expiresAt?: string | null } } };

export type RestorePurchasesMutationVariables = Exact<{
  input: RestorePurchasesInput;
}>;


export type RestorePurchasesMutation = { __typename?: 'Mutation', restorePurchases: { __typename?: 'RestorePurchasesOutput', subscription: { __typename?: 'MySubscription', plan: SubscriptionTier, status?: EntitlementStatus | null, expiresAt?: string | null } } };

export type RedeemPromoCodeMutationVariables = Exact<{
  input: RedeemPromoCodeInput;
}>;


export type RedeemPromoCodeMutation = { __typename?: 'Mutation', redeemPromoCode: { __typename?: 'RedeemPromoCodeOutput', subscription: { __typename?: 'MySubscription', plan: SubscriptionTier, status?: EntitlementStatus | null, expiresAt?: string | null } } };

export type MyInviteQueryVariables = Exact<{ [key: string]: never; }>;


export type MyInviteQuery = { __typename?: 'Query', myInvite: { __typename?: 'MyInviteOutput', invite: { __typename?: 'MyInvite', code: string, link: string, rewardDays: number, maxRewards: number, rewardedCount: number, pendingCount: number, canApplyCode: boolean, invited: boolean } } };

export type ApplyInviteCodeMutationVariables = Exact<{
  input: ApplyInviteCodeInput;
}>;


export type ApplyInviteCodeMutation = { __typename?: 'Mutation', applyInviteCode: { __typename?: 'ApplyInviteCodeOutput', invite: { __typename?: 'MyInvite', code: string, link: string, rewardDays: number, maxRewards: number, rewardedCount: number, pendingCount: number, canApplyCode: boolean, invited: boolean } } };

export type ConsumableProductsQueryVariables = Exact<{ [key: string]: never; }>;


export type ConsumableProductsQuery = { __typename?: 'Query', consumableProducts: { __typename?: 'ConsumableProductsOutput', products: Array<{ __typename?: 'ConsumableProduct', productId: string, kind: ConsumableKind, quantity: number }> } };

export type MyBalancesQueryVariables = Exact<{ [key: string]: never; }>;


export type MyBalancesQuery = { __typename?: 'Query', myBalances: { __typename?: 'MyBalancesOutput', balances: { __typename?: 'Balances', superLikes: number, boosts: number } } };

export type VerifyAppStoreConsumableMutationVariables = Exact<{
  input: VerifyAppStoreConsumableInput;
}>;


export type VerifyAppStoreConsumableMutation = { __typename?: 'Mutation', verifyAppStoreConsumable: { __typename?: 'VerifyAppStoreConsumableOutput', balances: { __typename?: 'Balances', superLikes: number, boosts: number } } };

export type VerifyPlayConsumableMutationVariables = Exact<{
  input: VerifyPlayConsumableInput;
}>;


export type VerifyPlayConsumableMutation = { __typename?: 'Mutation', verifyPlayConsumable: { __typename?: 'VerifyPlayConsumableOutput', balances: { __typename?: 'Balances', superLikes: number, boosts: number } } };

export type SubmitSupportRequestMutationVariables = Exact<{
  input: SubmitSupportRequestInput;
}>;


export type SubmitSupportRequestMutation = { __typename?: 'Mutation', submitSupportRequest: { __typename?: 'SubmitSupportRequestOutput', request: { __typename?: 'SupportRequest', id: string, category: SupportCategory, createdAt: string } } };

export type CreateSupportScreenshotUploadMutationVariables = Exact<{
  input: CreateSupportScreenshotUploadInput;
}>;


export type CreateSupportScreenshotUploadMutation = { __typename?: 'Mutation', createSupportScreenshotUpload: { __typename?: 'CreateSupportScreenshotUploadOutput', upload: { __typename?: 'PresignedUpload', uploadUrl: string, file: { __typename?: 'File', id: string } } } };

export type ConfirmSupportScreenshotUploadMutationVariables = Exact<{
  input: ConfirmSupportScreenshotUploadInput;
}>;


export type ConfirmSupportScreenshotUploadMutation = { __typename?: 'Mutation', confirmSupportScreenshotUpload: { __typename?: 'ConfirmSupportScreenshotUploadOutput', file: { __typename?: 'File', id: string, status: FileStatus } } };

export type SwipeLimitsFieldsFragment = { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, superLikesBalance: number, canRewind: boolean };

export type SwipeLimitsQueryVariables = Exact<{ [key: string]: never; }>;


export type SwipeLimitsQuery = { __typename?: 'Query', swipeLimits: { __typename?: 'SwipeLimitsOutput', limits: { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, superLikesBalance: number, canRewind: boolean } } };

export type SwipeMutationVariables = Exact<{
  input: SwipeInput;
}>;


export type SwipeMutation = { __typename?: 'Mutation', swipe: { __typename?: 'SwipeOutput', swipe: { __typename?: 'Swipe', id: string, targetId: string, action: SwipeAction }, match?: { __typename?: 'SwipeMatch', id: string, createdAt: string, isSuperLike: boolean, expiresAt?: string | null, canExtend: boolean, conversationId?: string | null, other: { __typename?: 'PublicProfile', userId: string, firstName?: string | null, age?: number | null, distanceKm?: number | null, gender?: Gender | null, bio?: string | null, interests: Array<string>, jobTitle?: string | null, company?: string | null, school?: string | null, heightCm?: number | null, lookingFor?: LookingFor | null, smoking?: Smoking | null, drinking?: Drinking | null, workout?: Workout | null, pets?: Pets | null, diet?: Diet | null, zodiac?: Zodiac | null, religion?: Religion | null, recentlyActive: boolean, verified: boolean, passportPlace?: { __typename?: 'Place', id: string, name: string, countryName: string } | null, photos: Array<{ __typename?: 'Photo', id: string, url: string }>, prompts: Array<{ __typename?: 'ProfilePromptAnswer', key: string, answer: string }>, video?: { __typename?: 'ProfileVideo', id: string, url: string, durationMs: number, width: number, height: number } | null, spotify?: { __typename?: 'PublicSpotify', topArtists: Array<{ __typename?: 'SpotifyArtist', id: string, name: string, imageUrl?: string | null, spotifyUrl: string }>, anthem?: { __typename?: 'SpotifyTrack', id: string, title: string, artists: Array<string>, imageUrl?: string | null, spotifyUrl: string } | null } | null } } | null, limits: { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, superLikesBalance: number, canRewind: boolean } } };

export type RewindMutationVariables = Exact<{ [key: string]: never; }>;


export type RewindMutation = { __typename?: 'Mutation', rewind: { __typename?: 'RewindOutput', swipe: { __typename?: 'Swipe', id: string, targetId: string, action: SwipeAction }, limits: { __typename?: 'SwipeLimits', likesRemaining?: number | null, likesResetAt?: string | null, superLikesRemaining?: number | null, superLikesResetAt: string, superLikesBalance: number, canRewind: boolean } } };

export type PlaceFieldsFragment = { __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string };

export type PassportStatusFieldsFragment = { __typename?: 'PassportStatus', setAt?: string | null, canUsePassport: boolean, active?: { __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string } | null, recent: Array<{ __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string }> };

export type MyPassportQueryVariables = Exact<{ [key: string]: never; }>;


export type MyPassportQuery = { __typename?: 'Query', myPassport: { __typename?: 'MyPassportOutput', passport: { __typename?: 'PassportStatus', setAt?: string | null, canUsePassport: boolean, active?: { __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string } | null, recent: Array<{ __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string }> } } };

export type SearchPlacesQueryVariables = Exact<{
  input: SearchPlacesInput;
}>;


export type SearchPlacesQuery = { __typename?: 'Query', searchPlaces: { __typename?: 'SearchPlacesOutput', places: Array<{ __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string }> } };

export type SetPassportLocationMutationVariables = Exact<{
  input: SetPassportLocationInput;
}>;


export type SetPassportLocationMutation = { __typename?: 'Mutation', setPassportLocation: { __typename?: 'SetPassportLocationOutput', passport: { __typename?: 'PassportStatus', setAt?: string | null, canUsePassport: boolean, active?: { __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string } | null, recent: Array<{ __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string }> } } };

export type ClearPassportMutationVariables = Exact<{ [key: string]: never; }>;


export type ClearPassportMutation = { __typename?: 'Mutation', clearPassport: { __typename?: 'ClearPassportOutput', passport: { __typename?: 'PassportStatus', setAt?: string | null, canUsePassport: boolean, active?: { __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string } | null, recent: Array<{ __typename?: 'Place', id: string, name: string, countryCode: string, countryName: string }> } } };

export type MeFieldsFragment = { __typename?: 'Me', id: string, email?: string | null, locale: Locale, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { __typename?: 'Query', me: { __typename?: 'MeOutput', me: { __typename?: 'Me', id: string, email?: string | null, locale: Locale, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } } };

export type UpdateOnboardingMutationVariables = Exact<{
  input: UpdateOnboardingInput;
}>;


export type UpdateOnboardingMutation = { __typename?: 'Mutation', updateOnboarding: { __typename?: 'UpdateOnboardingOutput', me: { __typename?: 'Me', id: string, email?: string | null, locale: Locale, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } } };

export type ConfirmBirthdayMutationVariables = Exact<{
  input: ConfirmBirthdayInput;
}>;


export type ConfirmBirthdayMutation = { __typename?: 'Mutation', confirmBirthday: { __typename?: 'ConfirmBirthdayOutput', me: { __typename?: 'Me', id: string, email?: string | null, locale: Locale, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } } };

export type UpdateLocationMutationVariables = Exact<{
  input: UpdateLocationInput;
}>;


export type UpdateLocationMutation = { __typename?: 'Mutation', updateLocation: { __typename?: 'UpdateLocationOutput', me: { __typename?: 'Me', id: string, email?: string | null, locale: Locale, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } } };

export type CompleteOnboardingMutationVariables = Exact<{ [key: string]: never; }>;


export type CompleteOnboardingMutation = { __typename?: 'Mutation', completeOnboarding: { __typename?: 'CompleteOnboardingOutput', me: { __typename?: 'Me', id: string, email?: string | null, locale: Locale, status: MemberStatus, firstName?: string | null, birthday?: string | null, birthdayConfirmedAt?: string | null, gender?: Gender | null, interestedIn: Array<Gender>, onboarding: { __typename?: 'OnboardingStatus', completed: boolean, nextStep: OnboardingStep } } } };

export type MyIdentitiesQueryVariables = Exact<{ [key: string]: never; }>;


export type MyIdentitiesQuery = { __typename?: 'Query', myIdentities: { __typename?: 'MyIdentitiesOutput', identities: Array<{ __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, phone?: string | null, createdAt: string }> } };

export type UpdateLocaleMutationVariables = Exact<{
  input: UpdateLocaleInput;
}>;


export type UpdateLocaleMutation = { __typename?: 'Mutation', updateLocale: { __typename?: 'UpdateLocaleOutput', me: { __typename?: 'Me', id: string, locale: Locale } } };

export type RequestEmailChangeMutationVariables = Exact<{
  input: RequestEmailChangeInput;
}>;


export type RequestEmailChangeMutation = { __typename?: 'Mutation', requestEmailChange: { __typename?: 'RequestEmailChangeOutput', request: { __typename?: 'ContactChangeRequest', expiresAt: string, resendAvailableAt: string } } };

export type RequestPhoneChangeMutationVariables = Exact<{
  input: RequestPhoneChangeInput;
}>;


export type RequestPhoneChangeMutation = { __typename?: 'Mutation', requestPhoneChange: { __typename?: 'RequestPhoneChangeOutput', request: { __typename?: 'ContactChangeRequest', expiresAt: string, resendAvailableAt: string } } };

export type ConfirmPhoneChangeMutationVariables = Exact<{
  input: ConfirmPhoneChangeInput;
}>;


export type ConfirmPhoneChangeMutation = { __typename?: 'Mutation', confirmPhoneChange: { __typename?: 'ConfirmPhoneChangeOutput', phone: string } };

export type ConfirmEmailChangeMutationVariables = Exact<{
  input: ConfirmEmailChangeInput;
}>;


export type ConfirmEmailChangeMutation = { __typename?: 'Mutation', confirmEmailChange: { __typename?: 'ConfirmEmailChangeOutput', email: string } };

export type LinkGoogleIdentityMutationVariables = Exact<{
  input: LinkGoogleIdentityInput;
}>;


export type LinkGoogleIdentityMutation = { __typename?: 'Mutation', linkGoogleIdentity: { __typename?: 'LinkGoogleIdentityOutput', identity: { __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, phone?: string | null, createdAt: string } } };

export type LinkFacebookIdentityMutationVariables = Exact<{
  input: LinkFacebookIdentityInput;
}>;


export type LinkFacebookIdentityMutation = { __typename?: 'Mutation', linkFacebookIdentity: { __typename?: 'LinkFacebookIdentityOutput', identity: { __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, phone?: string | null, createdAt: string } } };

export type LinkAppleIdentityMutationVariables = Exact<{
  input: LinkAppleIdentityInput;
}>;


export type LinkAppleIdentityMutation = { __typename?: 'Mutation', linkAppleIdentity: { __typename?: 'LinkAppleIdentityOutput', identity: { __typename?: 'MemberIdentity', id: string, provider: AuthProvider, email?: string | null, phone?: string | null, createdAt: string } } };

export type UnlinkIdentityMutationVariables = Exact<{
  input: UnlinkIdentityInput;
}>;


export type UnlinkIdentityMutation = { __typename?: 'Mutation', unlinkIdentity: { __typename?: 'UnlinkIdentityOutput', ok: boolean } };

export type DeleteAccountMutationVariables = Exact<{
  input: DeleteAccountInput;
}>;


export type DeleteAccountMutation = { __typename?: 'Mutation', deleteAccount: { __typename?: 'DeleteAccountOutput', deletion: { __typename?: 'AccountDeletion', deletedAt: string, purgeAt: string } } };

export type MyDataExportQueryVariables = Exact<{ [key: string]: never; }>;


export type MyDataExportQuery = { __typename?: 'Query', myDataExport: { __typename?: 'MyDataExportOutput', dataExport?: { __typename?: 'DataExport', id: string, status: DataExportStatus, requestedAt: string, readyAt?: string | null, expiresAt?: string | null } | null } };

export type RequestDataExportMutationVariables = Exact<{ [key: string]: never; }>;


export type RequestDataExportMutation = { __typename?: 'Mutation', requestDataExport: { __typename?: 'RequestDataExportOutput', dataExport: { __typename?: 'DataExport', id: string, status: DataExportStatus, requestedAt: string, readyAt?: string | null, expiresAt?: string | null } } };

export type DownloadDataExportMutationVariables = Exact<{
  input: DownloadDataExportInput;
}>;


export type DownloadDataExportMutation = { __typename?: 'Mutation', downloadDataExport: { __typename?: 'DownloadDataExportOutput', url: string } };

export const AuthPayloadFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<AuthPayloadFieldsFragment, unknown>;
export const CallFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]} as unknown as DocumentNode<CallFieldsFragment, unknown>;
export const CallJoinFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallJoinFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CallJoin"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"token"}},{"kind":"Field","name":{"kind":"Name","value":"room"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]} as unknown as DocumentNode<CallJoinFieldsFragment, unknown>;
export const VideoCallSettingsFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"VideoCallSettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoCallSettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"theirs"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}}]}}]} as unknown as DocumentNode<VideoCallSettingsFieldsFragment, unknown>;
export const GifFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}}]} as unknown as DocumentNode<GifFieldsFragment, unknown>;
export const ChatMessageFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}}]} as unknown as DocumentNode<ChatMessageFieldsFragment, unknown>;
export const PublicProfileFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<PublicProfileFieldsFragment, unknown>;
export const ChatConversationFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatConversationFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatConversation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"matchId"}},{"kind":"Field","name":{"kind":"Name","value":"otherUserId"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessageAt"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"otherLastReadMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"videoCalls"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"VideoCallSettingsFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"VideoCallSettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoCallSettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"theirs"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<ChatConversationFieldsFragment, unknown>;
export const DeckCardFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DeckCardFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeckCard"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"superLikedYou"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<DeckCardFieldsFragment, unknown>;
export const BoostStatusFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BoostStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"BoostStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"remaining"}},{"kind":"Field","name":{"kind":"Name","value":"monthlyAllowance"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"resetsAt"}},{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"startsAt"}},{"kind":"Field","name":{"kind":"Name","value":"endsAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"summary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"views"}},{"kind":"Field","name":{"kind":"Name","value":"likes"}}]}}]}}]} as unknown as DocumentNode<BoostStatusFieldsFragment, unknown>;
export const MatchFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MatchFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Match"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"isNew"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<MatchFieldsFragment, unknown>;
export const MyVerificationFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyVerificationFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyVerification"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"badge"}},{"kind":"Field","name":{"kind":"Name","value":"verifiedAt"}},{"kind":"Field","name":{"kind":"Name","value":"reason"}},{"kind":"Field","name":{"kind":"Name","value":"attemptsLeft"}}]}}]} as unknown as DocumentNode<MyVerificationFieldsFragment, unknown>;
export const PhotoFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Photo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<PhotoFieldsFragment, unknown>;
export const ProfileVideoFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileVideoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ProfileVideo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"rejectionReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<ProfileVideoFieldsFragment, unknown>;
export const SpotifyTrackFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpotifyTrackFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SpotifyTrack"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]} as unknown as DocumentNode<SpotifyTrackFieldsFragment, unknown>;
export const MySpotifyFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MySpotifyFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MySpotify"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"connectedAt"}},{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SpotifyTrackFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpotifyTrackFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SpotifyTrack"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]} as unknown as DocumentNode<MySpotifyFieldsFragment, unknown>;
export const MyProfileFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"showRecentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"hideAge"}},{"kind":"Field","name":{"kind":"Name","value":"hideDistance"}},{"kind":"Field","name":{"kind":"Name","value":"canHideAgeDistance"}},{"kind":"Field","name":{"kind":"Name","value":"incognito"}},{"kind":"Field","name":{"kind":"Name","value":"canGoIncognito"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<MyProfileFieldsFragment, unknown>;
export const DiscoverySettingsFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DiscoverySettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoverySettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"maxDistanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"ageMin"}},{"kind":"Field","name":{"kind":"Name","value":"ageMax"}},{"kind":"Field","name":{"kind":"Name","value":"showGenders"}},{"kind":"Field","name":{"kind":"Name","value":"widenWhenEmpty"}}]}}]} as unknown as DocumentNode<DiscoverySettingsFieldsFragment, unknown>;
export const SwipeLimitsFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesBalance"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<SwipeLimitsFieldsFragment, unknown>;
export const PlaceFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PlaceFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Place"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryCode"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}}]} as unknown as DocumentNode<PlaceFieldsFragment, unknown>;
export const PassportStatusFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PassportStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PassportStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"setAt"}},{"kind":"Field","name":{"kind":"Name","value":"recent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"canUsePassport"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PlaceFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Place"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryCode"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}}]} as unknown as DocumentNode<PassportStatusFieldsFragment, unknown>;
export const MeFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<MeFieldsFragment, unknown>;
export const AppStatusDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AppStatus"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"platform"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DevicePlatform"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"version"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"appStatus"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"platform"},"value":{"kind":"Variable","name":{"kind":"Name","value":"platform"}}},{"kind":"Argument","name":{"kind":"Name","value":"version"},"value":{"kind":"Variable","name":{"kind":"Name","value":"version"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"forceUpdate"}},{"kind":"Field","name":{"kind":"Name","value":"softUpdate"}},{"kind":"Field","name":{"kind":"Name","value":"storeUrl"}},{"kind":"Field","name":{"kind":"Name","value":"maintenance"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"messageEn"}},{"kind":"Field","name":{"kind":"Name","value":"messageVi"}},{"kind":"Field","name":{"kind":"Name","value":"endsAt"}}]}}]}}]}}]} as unknown as DocumentNode<AppStatusQuery, AppStatusQueryVariables>;
export const LegalDocumentVersionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LegalDocumentVersions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"legalDocumentVersions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"versions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"version"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]}}]}}]} as unknown as DocumentNode<LegalDocumentVersionsQuery, LegalDocumentVersionsQueryVariables>;
export const LegalDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LegalDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LegalDocumentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"legalDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"version"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}},{"kind":"Field","name":{"kind":"Name","value":"content"}}]}}]}}]}}]} as unknown as DocumentNode<LegalDocumentQuery, LegalDocumentQueryVariables>;
export const RequestEmailOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestEmailOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestEmailOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestEmailOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"challenge"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"challengeId"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]}}]} as unknown as DocumentNode<RequestEmailOtpMutation, RequestEmailOtpMutationVariables>;
export const VerifyEmailOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyEmailOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyEmailOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyEmailOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<VerifyEmailOtpMutation, VerifyEmailOtpMutationVariables>;
export const RequestPhoneOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestPhoneOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestPhoneOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestPhoneOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"challenge"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"challengeId"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]}}]} as unknown as DocumentNode<RequestPhoneOtpMutation, RequestPhoneOtpMutationVariables>;
export const VerifyPhoneOtpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyPhoneOtp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyPhoneOtpInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyPhoneOtp"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<VerifyPhoneOtpMutation, VerifyPhoneOtpMutationVariables>;
export const PhoneCountriesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PhoneCountries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"phoneCountries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"countries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"dialCode"}}]}}]}}]}}]} as unknown as DocumentNode<PhoneCountriesQuery, PhoneCountriesQueryVariables>;
export const SignInWithGoogleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithGoogle"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithGoogleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithGoogle"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithGoogleMutation, SignInWithGoogleMutationVariables>;
export const SignInWithFacebookDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithFacebook"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithFacebookInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithFacebook"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithFacebookMutation, SignInWithFacebookMutationVariables>;
export const SignInWithAppleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignInWithApple"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInWithAppleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signInWithApple"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignInWithAppleMutation, SignInWithAppleMutationVariables>;
export const AcceptConsentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AcceptConsent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AcceptConsentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acceptConsent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<AcceptConsentMutation, AcceptConsentMutationVariables>;
export const RestoreAccountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreAccount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RestoreAccountInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreAccount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthPayloadFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthPayloadFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthPayload"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"isNewUser"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<RestoreAccountMutation, RestoreAccountMutationVariables>;
export const SignOutDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignOut"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signOut"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<SignOutMutation, SignOutMutationVariables>;
export const RefreshSessionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RefreshSession"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RefreshSessionInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"refreshSession"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"session"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessToken"}},{"kind":"Field","name":{"kind":"Name","value":"refreshToken"}},{"kind":"Field","name":{"kind":"Name","value":"needsConsent"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]}}]}}]} as unknown as DocumentNode<RefreshSessionMutation, RefreshSessionMutationVariables>;
export const SignOutEverywhereDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignOutEverywhere"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signOutEverywhere"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<SignOutEverywhereMutation, SignOutEverywhereMutationVariables>;
export const SetVideoCallsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetVideoCalls"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetVideoCallsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setVideoCalls"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"videoCalls"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"VideoCallSettingsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"VideoCallSettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoCallSettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"theirs"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}}]}}]} as unknown as DocumentNode<SetVideoCallsMutation, SetVideoCallsMutationVariables>;
export const StartCallDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"StartCall"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"StartCallInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"startCall"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallFields"}},{"kind":"Field","name":{"kind":"Name","value":"join"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallJoinFields"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallJoinFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CallJoin"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"token"}},{"kind":"Field","name":{"kind":"Name","value":"room"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]} as unknown as DocumentNode<StartCallMutation, StartCallMutationVariables>;
export const AnswerCallDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AnswerCall"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AnswerCallInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"answerCall"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallFields"}},{"kind":"Field","name":{"kind":"Name","value":"join"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallJoinFields"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallJoinFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CallJoin"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"token"}},{"kind":"Field","name":{"kind":"Name","value":"room"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]} as unknown as DocumentNode<AnswerCallMutation, AnswerCallMutationVariables>;
export const DeclineCallDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeclineCall"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeclineCallInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"declineCall"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]} as unknown as DocumentNode<DeclineCallMutation, DeclineCallMutationVariables>;
export const EndCallDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"EndCall"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"EndCallInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"endCall"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]} as unknown as DocumentNode<EndCallMutation, EndCallMutationVariables>;
export const KeepCallAliveDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"KeepCallAlive"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"KeepCallAliveInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"keepCallAlive"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<KeepCallAliveMutation, KeepCallAliveMutationVariables>;
export const SendMessageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SendMessage"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SendMessageInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"sendMessage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<SendMessageMutation, SendMessageMutationVariables>;
export const CreateChatPhotoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateChatPhotoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateChatPhotoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createChatPhotoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}}]}}]}}]} as unknown as DocumentNode<CreateChatPhotoUploadMutation, CreateChatPhotoUploadMutationVariables>;
export const CreateChatVoiceUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateChatVoiceUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateChatVoiceUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createChatVoiceUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}}]}}]}}]} as unknown as DocumentNode<CreateChatVoiceUploadMutation, CreateChatVoiceUploadMutationVariables>;
export const UnsendMessageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UnsendMessage"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UnsendMessageInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unsendMessage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<UnsendMessageMutation, UnsendMessageMutationVariables>;
export const MarkConversationReadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MarkConversationRead"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MarkConversationReadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"markConversationRead"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"receipt"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"lastReadMessageId"}}]}}]}}]}}]} as unknown as DocumentNode<MarkConversationReadMutation, MarkConversationReadMutationVariables>;
export const SetTypingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetTyping"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetTypingInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setTyping"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<SetTypingMutation, SetTypingMutationVariables>;
export const ActiveCallDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ActiveCall"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"activeCall"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]} as unknown as DocumentNode<ActiveCallQuery, ActiveCallQueryVariables>;
export const ConversationsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Conversations"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConversationsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conversations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatConversationFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"VideoCallSettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoCallSettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"theirs"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatConversationFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatConversation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"matchId"}},{"kind":"Field","name":{"kind":"Name","value":"otherUserId"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessageAt"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"otherLastReadMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"videoCalls"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"VideoCallSettingsFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]} as unknown as DocumentNode<ConversationsQuery, ConversationsQueryVariables>;
export const ConversationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Conversation"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConversationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conversation"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conversation"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatConversationFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"VideoCallSettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoCallSettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"theirs"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatConversationFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatConversation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"matchId"}},{"kind":"Field","name":{"kind":"Name","value":"otherUserId"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessageAt"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"otherLastReadMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"videoCalls"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"VideoCallSettingsFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]} as unknown as DocumentNode<ConversationQuery, ConversationQueryVariables>;
export const MessagesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Messages"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MessagesInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"messages"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"hasPreviousPage"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<MessagesQuery, MessagesQueryVariables>;
export const UnreadSummaryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"UnreadSummary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unreadSummary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conversations"}},{"kind":"Field","name":{"kind":"Name","value":"messages"}}]}}]}}]} as unknown as DocumentNode<UnreadSummaryQuery, UnreadSummaryQueryVariables>;
export const IcebreakersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Icebreakers"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"IcebreakersInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"icebreakers"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"icebreakers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"text"}}]}}]}}]}}]} as unknown as DocumentNode<IcebreakersQuery, IcebreakersQueryVariables>;
export const TrendingGifsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"TrendingGifs"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"TrendingGifsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"trendingGifs"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}}]} as unknown as DocumentNode<TrendingGifsQuery, TrendingGifsQueryVariables>;
export const SearchGifsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SearchGifs"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SearchGifsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchGifs"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}}]} as unknown as DocumentNode<SearchGifsQuery, SearchGifsQueryVariables>;
export const CallChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"CallChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"callChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CallFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"videoCalls"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"VideoCallSettingsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CallFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Call"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"callerId"}},{"kind":"Field","name":{"kind":"Name","value":"calleeId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"endReason"}},{"kind":"Field","name":{"kind":"Name","value":"outgoing"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"answeredAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"VideoCallSettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoCallSettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"theirs"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}}]}}]} as unknown as DocumentNode<CallChangedSubscription, CallChangedSubscriptionVariables>;
export const MessageAddedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"MessageAdded"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MessageAddedInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"messageAdded"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<MessageAddedSubscription, MessageAddedSubscriptionVariables>;
export const MessageUnsentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"MessageUnsent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MessageUnsentInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"messageUnsent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ChatMessageFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"GifFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Gif"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"stillUrl"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"title"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ChatMessageFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ChatMessage"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"clientMessageId"}},{"kind":"Field","name":{"kind":"Name","value":"senderId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"text"}},{"kind":"Field","name":{"kind":"Name","value":"photoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"gif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"GifFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"voiceUrl"}},{"kind":"Field","name":{"kind":"Name","value":"voiceDurationMs"}},{"kind":"Field","name":{"kind":"Name","value":"voiceWaveform"}},{"kind":"Field","name":{"kind":"Name","value":"call"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"durationS"}}]}},{"kind":"Field","name":{"kind":"Name","value":"unsentAt"}},{"kind":"Field","name":{"kind":"Name","value":"unsendableUntil"}},{"kind":"Field","name":{"kind":"Name","value":"mine"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<MessageUnsentSubscription, MessageUnsentSubscriptionVariables>;
export const TypingChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"TypingChanged"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"TypingChangedInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"typingChanged"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"isTyping"}}]}}]}}]} as unknown as DocumentNode<TypingChangedSubscription, TypingChangedSubscriptionVariables>;
export const ConversationReadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"ConversationRead"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConversationReadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conversationRead"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"receipt"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"lastReadMessageId"}}]}}]}}]}}]} as unknown as DocumentNode<ConversationReadSubscription, ConversationReadSubscriptionVariables>;
export const DiscoveryDeckDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DiscoveryDeck"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoveryDeckInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"discoveryDeck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cards"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DeckCardFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"exhausted"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"widened"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"distance"}},{"kind":"Field","name":{"kind":"Name","value":"age"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DeckCardFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeckCard"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"superLikedYou"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<DiscoveryDeckQuery, DiscoveryDeckQueryVariables>;
export const ExploreDeckDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ExploreDeck"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ExploreDeckInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"exploreDeck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cards"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DeckCardFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"exhausted"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"widened"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"distance"}},{"kind":"Field","name":{"kind":"Name","value":"age"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DeckCardFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeckCard"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"superLikedYou"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<ExploreDeckQuery, ExploreDeckQueryVariables>;
export const TopPicksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"TopPicks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topPicks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cards"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DeckCardFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"locked"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}},{"kind":"Field","name":{"kind":"Name","value":"refreshesAt"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DeckCardFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeckCard"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"superLikedYou"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<TopPicksQuery, TopPicksQueryVariables>;
export const MyBoostDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyBoost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myBoost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"boost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"BoostStatusFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BoostStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"BoostStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"remaining"}},{"kind":"Field","name":{"kind":"Name","value":"monthlyAllowance"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"resetsAt"}},{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"startsAt"}},{"kind":"Field","name":{"kind":"Name","value":"endsAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"summary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"views"}},{"kind":"Field","name":{"kind":"Name","value":"likes"}}]}}]}}]} as unknown as DocumentNode<MyBoostQuery, MyBoostQueryVariables>;
export const ActivateBoostDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ActivateBoost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"activateBoost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"boost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"BoostStatusFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BoostStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"BoostStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"remaining"}},{"kind":"Field","name":{"kind":"Name","value":"monthlyAllowance"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"resetsAt"}},{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"startsAt"}},{"kind":"Field","name":{"kind":"Name","value":"endsAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"summary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"views"}},{"kind":"Field","name":{"kind":"Name","value":"likes"}}]}}]}}]} as unknown as DocumentNode<ActivateBoostMutation, ActivateBoostMutationVariables>;
export const DismissBoostSummaryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DismissBoostSummary"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DismissBoostSummaryInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dismissBoostSummary"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"boost"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"BoostStatusFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"BoostStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"BoostStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"remaining"}},{"kind":"Field","name":{"kind":"Name","value":"monthlyAllowance"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"resetsAt"}},{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"startsAt"}},{"kind":"Field","name":{"kind":"Name","value":"endsAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"summary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"views"}},{"kind":"Field","name":{"kind":"Name","value":"likes"}}]}}]}}]} as unknown as DocumentNode<DismissBoostSummaryMutation, DismissBoostSummaryMutationVariables>;
export const MyCardPreviewDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyCardPreview"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myCardPreview"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"card"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<MyCardPreviewQuery, MyCardPreviewQueryVariables>;
export const UnseenMatchesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"UnseenMatches"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unseenMatches"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"matches"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MatchFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MatchFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Match"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"isNew"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]} as unknown as DocumentNode<UnseenMatchesQuery, UnseenMatchesQueryVariables>;
export const MarkMatchSeenDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MarkMatchSeen"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MarkMatchSeenInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"markMatchSeen"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<MarkMatchSeenMutation, MarkMatchSeenMutationVariables>;
export const MatchesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Matches"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MatchesInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"matches"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MatchFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MatchFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Match"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"isNew"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]} as unknown as DocumentNode<MatchesQuery, MatchesQueryVariables>;
export const MatchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Match"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MatchInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"match"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"match"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MatchFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MatchFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Match"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"isNew"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]} as unknown as DocumentNode<MatchQuery, MatchQueryVariables>;
export const LikesYouDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LikesYou"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LikesYouInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesYou"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"count"}},{"kind":"Field","name":{"kind":"Name","value":"unlocked"}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previews"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"profiles"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"likedAt"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}}]} as unknown as DocumentNode<LikesYouQuery, LikesYouQueryVariables>;
export const ExtendMatchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ExtendMatch"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ExtendMatchInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"extendMatch"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"match"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}}]}}]}}]}}]} as unknown as DocumentNode<ExtendMatchMutation, ExtendMatchMutationVariables>;
export const UnmatchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"Unmatch"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UnmatchInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unmatch"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<UnmatchMutation, UnmatchMutationVariables>;
export const MatchCreatedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"MatchCreated"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"matchCreated"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"match"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MatchFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MatchFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Match"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"isNew"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"unreadCount"}},{"kind":"Field","name":{"kind":"Name","value":"lastMessage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}}]} as unknown as DocumentNode<MatchCreatedSubscription, MatchCreatedSubscriptionVariables>;
export const MatchRemovedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"MatchRemoved"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"matchRemoved"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"matchId"}}]}}]}}]} as unknown as DocumentNode<MatchRemovedSubscription, MatchRemovedSubscriptionVariables>;
export const SubmitBanAppealDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitBanAppeal"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SubmitBanAppealInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitBanAppeal"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"appeal"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]}}]} as unknown as DocumentNode<SubmitBanAppealMutation, SubmitBanAppealMutationVariables>;
export const MyModerationNoticesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyModerationNotices"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myModerationNotices"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"notices"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]}}]} as unknown as DocumentNode<MyModerationNoticesQuery, MyModerationNoticesQueryVariables>;
export const AcknowledgeModerationNoticeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AcknowledgeModerationNotice"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AcknowledgeModerationNoticeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acknowledgeModerationNotice"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<AcknowledgeModerationNoticeMutation, AcknowledgeModerationNoticeMutationVariables>;
export const MyVerificationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyVerification"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myVerification"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verification"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyVerificationFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyVerificationFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyVerification"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"badge"}},{"kind":"Field","name":{"kind":"Name","value":"verifiedAt"}},{"kind":"Field","name":{"kind":"Name","value":"reason"}},{"kind":"Field","name":{"kind":"Name","value":"attemptsLeft"}}]}}]} as unknown as DocumentNode<MyVerificationQuery, MyVerificationQueryVariables>;
export const StartVerificationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"StartVerification"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"startVerification"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"request"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"pose"}}]}}]}}]}}]} as unknown as DocumentNode<StartVerificationMutation, StartVerificationMutationVariables>;
export const CreateVerificationUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateVerificationUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateVerificationUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createVerificationUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"upload"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}}]}}]}}]}}]} as unknown as DocumentNode<CreateVerificationUploadMutation, CreateVerificationUploadMutationVariables>;
export const SubmitVerificationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitVerification"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SubmitVerificationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitVerification"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verification"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyVerificationFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyVerificationFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyVerification"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"badge"}},{"kind":"Field","name":{"kind":"Name","value":"verifiedAt"}},{"kind":"Field","name":{"kind":"Name","value":"reason"}},{"kind":"Field","name":{"kind":"Name","value":"attemptsLeft"}}]}}]} as unknown as DocumentNode<SubmitVerificationMutation, SubmitVerificationMutationVariables>;
export const RegisterPushTokenDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RegisterPushToken"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RegisterPushTokenInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"registerPushToken"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<RegisterPushTokenMutation, RegisterPushTokenMutationVariables>;
export const UnregisterPushTokenDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UnregisterPushToken"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UnregisterPushTokenInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unregisterPushToken"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<UnregisterPushTokenMutation, UnregisterPushTokenMutationVariables>;
export const NotificationPreferencesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"NotificationPreferences"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"notificationPreferences"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"preferences"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"newMatch"}},{"kind":"Field","name":{"kind":"Name","value":"newMessage"}},{"kind":"Field","name":{"kind":"Name","value":"superLike"}},{"kind":"Field","name":{"kind":"Name","value":"accountUpdates"}}]}}]}}]}}]} as unknown as DocumentNode<NotificationPreferencesQuery, NotificationPreferencesQueryVariables>;
export const UpdateNotificationPreferencesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateNotificationPreferences"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateNotificationPreferencesInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateNotificationPreferences"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"preferences"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"newMatch"}},{"kind":"Field","name":{"kind":"Name","value":"newMessage"}},{"kind":"Field","name":{"kind":"Name","value":"superLike"}},{"kind":"Field","name":{"kind":"Name","value":"accountUpdates"}}]}}]}}]}}]} as unknown as DocumentNode<UpdateNotificationPreferencesMutation, UpdateNotificationPreferencesMutationVariables>;
export const MarketingEmailConsentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MarketingEmailConsent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"marketingEmailConsent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"consent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"optIn"}},{"kind":"Field","name":{"kind":"Name","value":"changedAt"}}]}}]}}]}}]} as unknown as DocumentNode<MarketingEmailConsentQuery, MarketingEmailConsentQueryVariables>;
export const SetMarketingEmailOptInDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetMarketingEmailOptIn"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetMarketingEmailOptInInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setMarketingEmailOptIn"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"consent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"optIn"}},{"kind":"Field","name":{"kind":"Name","value":"changedAt"}}]}}]}}]}}]} as unknown as DocumentNode<SetMarketingEmailOptInMutation, SetMarketingEmailOptInMutationVariables>;
export const MyPhotosDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyPhotos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myPhotos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PhotoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Photo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<MyPhotosQuery, MyPhotosQueryVariables>;
export const CreatePhotoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreatePhotoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreatePhotoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createPhotoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"upload"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}}]}}]}}]}}]} as unknown as DocumentNode<CreatePhotoUploadMutation, CreatePhotoUploadMutationVariables>;
export const ConfirmPhotoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmPhotoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmPhotoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmPhotoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"photo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PhotoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Photo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<ConfirmPhotoUploadMutation, ConfirmPhotoUploadMutationVariables>;
export const DeletePhotoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeletePhoto"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeletePhotoInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletePhoto"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<DeletePhotoMutation, DeletePhotoMutationVariables>;
export const ReorderPhotosDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderPhotos"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ReorderPhotosInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderPhotos"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PhotoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PhotoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Photo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}}]}}]} as unknown as DocumentNode<ReorderPhotosMutation, ReorderPhotosMutationVariables>;
export const MyVideoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyVideo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myVideo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ProfileVideoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileVideoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ProfileVideo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"rejectionReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<MyVideoQuery, MyVideoQueryVariables>;
export const CreateVideoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateVideoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateVideoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createVideoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"upload"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<CreateVideoUploadMutation, CreateVideoUploadMutationVariables>;
export const ConfirmVideoUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmVideoUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmVideoUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmVideoUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ProfileVideoFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ProfileVideoFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ProfileVideo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"moderationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"rejectionReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<ConfirmVideoUploadMutation, ConfirmVideoUploadMutationVariables>;
export const DeleteVideoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteVideo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteVideo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<DeleteVideoMutation, DeleteVideoMutationVariables>;
export const MyConnectedAccountsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyConnectedAccounts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myConnectedAccounts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MySpotifyFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpotifyTrackFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SpotifyTrack"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MySpotifyFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MySpotify"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"connectedAt"}},{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SpotifyTrackFields"}}]}}]}}]} as unknown as DocumentNode<MyConnectedAccountsQuery, MyConnectedAccountsQueryVariables>;
export const ConnectSpotifyDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConnectSpotify"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConnectSpotifyInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"connectSpotify"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]} as unknown as DocumentNode<ConnectSpotifyMutation, ConnectSpotifyMutationVariables>;
export const DisconnectSpotifyDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DisconnectSpotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"disconnectSpotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<DisconnectSpotifyMutation, DisconnectSpotifyMutationVariables>;
export const SpotifyTopTracksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SpotifyTopTracks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"spotifyTopTracks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"tracks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SpotifyTrackFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpotifyTrackFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SpotifyTrack"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]} as unknown as DocumentNode<SpotifyTopTracksQuery, SpotifyTopTracksQueryVariables>;
export const SearchSpotifyTracksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SearchSpotifyTracks"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SearchSpotifyTracksInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchSpotifyTracks"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"tracks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SpotifyTrackFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpotifyTrackFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SpotifyTrack"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]} as unknown as DocumentNode<SearchSpotifyTracksQuery, SearchSpotifyTracksQueryVariables>;
export const SetSpotifyAnthemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetSpotifyAnthem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetSpotifyAnthemInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setSpotifyAnthem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MySpotifyFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SpotifyTrackFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SpotifyTrack"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MySpotifyFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MySpotify"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"connectedAt"}},{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SpotifyTrackFields"}}]}}]}}]} as unknown as DocumentNode<SetSpotifyAnthemMutation, SetSpotifyAnthemMutationVariables>;
export const MyProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"showRecentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"hideAge"}},{"kind":"Field","name":{"kind":"Name","value":"hideDistance"}},{"kind":"Field","name":{"kind":"Name","value":"canHideAgeDistance"}},{"kind":"Field","name":{"kind":"Name","value":"incognito"}},{"kind":"Field","name":{"kind":"Name","value":"canGoIncognito"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<MyProfileQuery, MyProfileQueryVariables>;
export const UpdateProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateProfile"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateProfileInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateProfile"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"showRecentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"hideAge"}},{"kind":"Field","name":{"kind":"Name","value":"hideDistance"}},{"kind":"Field","name":{"kind":"Name","value":"canHideAgeDistance"}},{"kind":"Field","name":{"kind":"Name","value":"incognito"}},{"kind":"Field","name":{"kind":"Name","value":"canGoIncognito"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<UpdateProfileMutation, UpdateProfileMutationVariables>;
export const PauseProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PauseProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"pauseProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"showRecentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"hideAge"}},{"kind":"Field","name":{"kind":"Name","value":"hideDistance"}},{"kind":"Field","name":{"kind":"Name","value":"canHideAgeDistance"}},{"kind":"Field","name":{"kind":"Name","value":"incognito"}},{"kind":"Field","name":{"kind":"Name","value":"canGoIncognito"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<PauseProfileMutation, PauseProfileMutationVariables>;
export const ResumeProfileDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ResumeProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resumeProfile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MyProfileFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MyProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"MyProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"showGender"}},{"kind":"Field","name":{"kind":"Name","value":"showRecentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"hideAge"}},{"kind":"Field","name":{"kind":"Name","value":"hideDistance"}},{"kind":"Field","name":{"kind":"Name","value":"canHideAgeDistance"}},{"kind":"Field","name":{"kind":"Name","value":"incognito"}},{"kind":"Field","name":{"kind":"Name","value":"canGoIncognito"}},{"kind":"Field","name":{"kind":"Name","value":"paused"}},{"kind":"Field","name":{"kind":"Name","value":"pausedAt"}}]}}]} as unknown as DocumentNode<ResumeProfileMutation, ResumeProfileMutationVariables>;
export const MyDiscoverySettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyDiscoverySettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDiscoverySettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"settings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DiscoverySettingsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DiscoverySettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoverySettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"maxDistanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"ageMin"}},{"kind":"Field","name":{"kind":"Name","value":"ageMax"}},{"kind":"Field","name":{"kind":"Name","value":"showGenders"}},{"kind":"Field","name":{"kind":"Name","value":"widenWhenEmpty"}}]}}]} as unknown as DocumentNode<MyDiscoverySettingsQuery, MyDiscoverySettingsQueryVariables>;
export const UpdateDiscoverySettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDiscoverySettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDiscoverySettingsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDiscoverySettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"settings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DiscoverySettingsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DiscoverySettingsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DiscoverySettings"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"maxDistanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"ageMin"}},{"kind":"Field","name":{"kind":"Name","value":"ageMax"}},{"kind":"Field","name":{"kind":"Name","value":"showGenders"}},{"kind":"Field","name":{"kind":"Name","value":"widenWhenEmpty"}}]}}]} as unknown as DocumentNode<UpdateDiscoverySettingsMutation, UpdateDiscoverySettingsMutationVariables>;
export const ContactBlockConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContactBlockConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"contactBlockConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"pepper"}},{"kind":"Field","name":{"kind":"Name","value":"pepperVersion"}},{"kind":"Field","name":{"kind":"Name","value":"maxHashes"}}]}}]}}]} as unknown as DocumentNode<ContactBlockConfigQuery, ContactBlockConfigQueryVariables>;
export const ContactBlocksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContactBlocks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"contactBlocks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"summary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"count"}},{"kind":"Field","name":{"kind":"Name","value":"syncedAt"}},{"kind":"Field","name":{"kind":"Name","value":"pepperVersion"}}]}}]}}]}}]} as unknown as DocumentNode<ContactBlocksQuery, ContactBlocksQueryVariables>;
export const SyncContactBlocksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SyncContactBlocks"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SyncContactBlocksInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"syncContactBlocks"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"summary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"count"}},{"kind":"Field","name":{"kind":"Name","value":"syncedAt"}},{"kind":"Field","name":{"kind":"Name","value":"pepperVersion"}}]}}]}}]}}]} as unknown as DocumentNode<SyncContactBlocksMutation, SyncContactBlocksMutationVariables>;
export const RemoveAllContactBlocksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveAllContactBlocks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeAllContactBlocks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<RemoveAllContactBlocksMutation, RemoveAllContactBlocksMutationVariables>;
export const BlockUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"BlockUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"BlockUserInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"blockUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<BlockUserMutation, BlockUserMutationVariables>;
export const ReportUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReportUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ReportUserInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reportUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<ReportUserMutation, ReportUserMutationVariables>;
export const ReportableContactsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ReportableContacts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reportableContacts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"contacts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"matchId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"matchedAt"}},{"kind":"Field","name":{"kind":"Name","value":"endedAt"}},{"kind":"Field","name":{"kind":"Name","value":"photo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]}}]} as unknown as DocumentNode<ReportableContactsQuery, ReportableContactsQueryVariables>;
export const SubscriptionProductsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SubscriptionProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscriptionProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"products"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"productId"}},{"kind":"Field","name":{"kind":"Name","value":"plan"}},{"kind":"Field","name":{"kind":"Name","value":"periodMonths"}}]}}]}}]}}]} as unknown as DocumentNode<SubscriptionProductsQuery, SubscriptionProductsQueryVariables>;
export const MySubscriptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MySubscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mySubscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"plan"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"store"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"willRenew"}},{"kind":"Field","name":{"kind":"Name","value":"managementUrl"}},{"kind":"Field","name":{"kind":"Name","value":"isTrial"}},{"kind":"Field","name":{"kind":"Name","value":"source"}}]}}]}}]}}]} as unknown as DocumentNode<MySubscriptionQuery, MySubscriptionQueryVariables>;
export const VerifyAppStorePurchaseDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyAppStorePurchase"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyAppStorePurchaseInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyAppStorePurchase"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"plan"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<VerifyAppStorePurchaseMutation, VerifyAppStorePurchaseMutationVariables>;
export const VerifyPlayPurchaseDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyPlayPurchase"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyPlayPurchaseInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyPlayPurchase"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"plan"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<VerifyPlayPurchaseMutation, VerifyPlayPurchaseMutationVariables>;
export const RestorePurchasesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestorePurchases"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RestorePurchasesInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restorePurchases"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"plan"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<RestorePurchasesMutation, RestorePurchasesMutationVariables>;
export const RedeemPromoCodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RedeemPromoCode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RedeemPromoCodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"redeemPromoCode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"subscription"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"plan"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<RedeemPromoCodeMutation, RedeemPromoCodeMutationVariables>;
export const MyInviteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyInvite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myInvite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"invite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"link"}},{"kind":"Field","name":{"kind":"Name","value":"rewardDays"}},{"kind":"Field","name":{"kind":"Name","value":"maxRewards"}},{"kind":"Field","name":{"kind":"Name","value":"rewardedCount"}},{"kind":"Field","name":{"kind":"Name","value":"pendingCount"}},{"kind":"Field","name":{"kind":"Name","value":"canApplyCode"}},{"kind":"Field","name":{"kind":"Name","value":"invited"}}]}}]}}]}}]} as unknown as DocumentNode<MyInviteQuery, MyInviteQueryVariables>;
export const ApplyInviteCodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ApplyInviteCode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ApplyInviteCodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"applyInviteCode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"invite"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"link"}},{"kind":"Field","name":{"kind":"Name","value":"rewardDays"}},{"kind":"Field","name":{"kind":"Name","value":"maxRewards"}},{"kind":"Field","name":{"kind":"Name","value":"rewardedCount"}},{"kind":"Field","name":{"kind":"Name","value":"pendingCount"}},{"kind":"Field","name":{"kind":"Name","value":"canApplyCode"}},{"kind":"Field","name":{"kind":"Name","value":"invited"}}]}}]}}]}}]} as unknown as DocumentNode<ApplyInviteCodeMutation, ApplyInviteCodeMutationVariables>;
export const ConsumableProductsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ConsumableProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"consumableProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"products"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"productId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"quantity"}}]}}]}}]}}]} as unknown as DocumentNode<ConsumableProductsQuery, ConsumableProductsQueryVariables>;
export const MyBalancesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyBalances"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myBalances"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balances"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"superLikes"}},{"kind":"Field","name":{"kind":"Name","value":"boosts"}}]}}]}}]}}]} as unknown as DocumentNode<MyBalancesQuery, MyBalancesQueryVariables>;
export const VerifyAppStoreConsumableDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyAppStoreConsumable"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyAppStoreConsumableInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyAppStoreConsumable"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balances"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"superLikes"}},{"kind":"Field","name":{"kind":"Name","value":"boosts"}}]}}]}}]}}]} as unknown as DocumentNode<VerifyAppStoreConsumableMutation, VerifyAppStoreConsumableMutationVariables>;
export const VerifyPlayConsumableDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"VerifyPlayConsumable"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"VerifyPlayConsumableInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"verifyPlayConsumable"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"balances"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"superLikes"}},{"kind":"Field","name":{"kind":"Name","value":"boosts"}}]}}]}}]}}]} as unknown as DocumentNode<VerifyPlayConsumableMutation, VerifyPlayConsumableMutationVariables>;
export const SubmitSupportRequestDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitSupportRequest"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SubmitSupportRequestInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitSupportRequest"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"request"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]}}]} as unknown as DocumentNode<SubmitSupportRequestMutation, SubmitSupportRequestMutationVariables>;
export const CreateSupportScreenshotUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSupportScreenshotUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateSupportScreenshotUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createSupportScreenshotUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"upload"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uploadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"file"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]}}]}}]} as unknown as DocumentNode<CreateSupportScreenshotUploadMutation, CreateSupportScreenshotUploadMutationVariables>;
export const ConfirmSupportScreenshotUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmSupportScreenshotUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmSupportScreenshotUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmSupportScreenshotUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"file"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]}}]} as unknown as DocumentNode<ConfirmSupportScreenshotUploadMutation, ConfirmSupportScreenshotUploadMutationVariables>;
export const SwipeLimitsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SwipeLimits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipeLimits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"limits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SwipeLimitsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesBalance"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<SwipeLimitsQuery, SwipeLimitsQueryVariables>;
export const SwipeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"Swipe"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipe"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}}]}},{"kind":"Field","name":{"kind":"Name","value":"match"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"isSuperLike"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"canExtend"}},{"kind":"Field","name":{"kind":"Name","value":"conversationId"}},{"kind":"Field","name":{"kind":"Name","value":"other"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublicProfileFields"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"limits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SwipeLimitsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublicProfileFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublicProfile"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userId"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"age"}},{"kind":"Field","name":{"kind":"Name","value":"distanceKm"}},{"kind":"Field","name":{"kind":"Name","value":"passportPlace"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"photos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bio"}},{"kind":"Field","name":{"kind":"Name","value":"interests"}},{"kind":"Field","name":{"kind":"Name","value":"jobTitle"}},{"kind":"Field","name":{"kind":"Name","value":"company"}},{"kind":"Field","name":{"kind":"Name","value":"school"}},{"kind":"Field","name":{"kind":"Name","value":"heightCm"}},{"kind":"Field","name":{"kind":"Name","value":"lookingFor"}},{"kind":"Field","name":{"kind":"Name","value":"smoking"}},{"kind":"Field","name":{"kind":"Name","value":"drinking"}},{"kind":"Field","name":{"kind":"Name","value":"workout"}},{"kind":"Field","name":{"kind":"Name","value":"pets"}},{"kind":"Field","name":{"kind":"Name","value":"diet"}},{"kind":"Field","name":{"kind":"Name","value":"zodiac"}},{"kind":"Field","name":{"kind":"Name","value":"religion"}},{"kind":"Field","name":{"kind":"Name","value":"recentlyActive"}},{"kind":"Field","name":{"kind":"Name","value":"verified"}},{"kind":"Field","name":{"kind":"Name","value":"prompts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"key"}},{"kind":"Field","name":{"kind":"Name","value":"answer"}}]}},{"kind":"Field","name":{"kind":"Name","value":"video"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"durationMs"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}},{"kind":"Field","name":{"kind":"Name","value":"spotify"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topArtists"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}},{"kind":"Field","name":{"kind":"Name","value":"anthem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"artists"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"spotifyUrl"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesBalance"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<SwipeMutation, SwipeMutationVariables>;
export const RewindDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"Rewind"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rewind"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"swipe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}}]}},{"kind":"Field","name":{"kind":"Name","value":"limits"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SwipeLimitsFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SwipeLimitsFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SwipeLimits"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"likesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"likesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesRemaining"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesResetAt"}},{"kind":"Field","name":{"kind":"Name","value":"superLikesBalance"}},{"kind":"Field","name":{"kind":"Name","value":"canRewind"}}]}}]} as unknown as DocumentNode<RewindMutation, RewindMutationVariables>;
export const MyPassportDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyPassport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myPassport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PassportStatusFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PlaceFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Place"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryCode"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PassportStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PassportStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"setAt"}},{"kind":"Field","name":{"kind":"Name","value":"recent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"canUsePassport"}}]}}]} as unknown as DocumentNode<MyPassportQuery, MyPassportQueryVariables>;
export const SearchPlacesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SearchPlaces"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SearchPlacesInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchPlaces"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"places"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PlaceFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Place"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryCode"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}}]} as unknown as DocumentNode<SearchPlacesQuery, SearchPlacesQueryVariables>;
export const SetPassportLocationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetPassportLocation"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetPassportLocationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setPassportLocation"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PassportStatusFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PlaceFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Place"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryCode"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PassportStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PassportStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"setAt"}},{"kind":"Field","name":{"kind":"Name","value":"recent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"canUsePassport"}}]}}]} as unknown as DocumentNode<SetPassportLocationMutation, SetPassportLocationMutationVariables>;
export const ClearPassportDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ClearPassport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clearPassport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PassportStatusFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PlaceFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Place"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"countryCode"}},{"kind":"Field","name":{"kind":"Name","value":"countryName"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PassportStatusFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PassportStatus"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"active"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"setAt"}},{"kind":"Field","name":{"kind":"Name","value":"recent"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PlaceFields"}}]}},{"kind":"Field","name":{"kind":"Name","value":"canUsePassport"}}]}}]} as unknown as DocumentNode<ClearPassportMutation, ClearPassportMutationVariables>;
export const MeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MeFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<MeQuery, MeQueryVariables>;
export const UpdateOnboardingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateOnboarding"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateOnboardingInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateOnboarding"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MeFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<UpdateOnboardingMutation, UpdateOnboardingMutationVariables>;
export const ConfirmBirthdayDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmBirthday"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmBirthdayInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmBirthday"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MeFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<ConfirmBirthdayMutation, ConfirmBirthdayMutationVariables>;
export const UpdateLocationDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateLocation"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateLocationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateLocation"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MeFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<UpdateLocationMutation, UpdateLocationMutationVariables>;
export const CompleteOnboardingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CompleteOnboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completeOnboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"MeFields"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"MeFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Me"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"birthday"}},{"kind":"Field","name":{"kind":"Name","value":"birthdayConfirmedAt"}},{"kind":"Field","name":{"kind":"Name","value":"gender"}},{"kind":"Field","name":{"kind":"Name","value":"interestedIn"}},{"kind":"Field","name":{"kind":"Name","value":"onboarding"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completed"}},{"kind":"Field","name":{"kind":"Name","value":"nextStep"}}]}}]}}]} as unknown as DocumentNode<CompleteOnboardingMutation, CompleteOnboardingMutationVariables>;
export const MyIdentitiesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyIdentities"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myIdentities"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identities"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"phone"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]}}]} as unknown as DocumentNode<MyIdentitiesQuery, MyIdentitiesQueryVariables>;
export const UpdateLocaleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateLocale"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateLocaleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateLocale"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"locale"}}]}}]}}]}}]} as unknown as DocumentNode<UpdateLocaleMutation, UpdateLocaleMutationVariables>;
export const RequestEmailChangeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestEmailChange"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestEmailChangeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestEmailChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"request"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]}}]} as unknown as DocumentNode<RequestEmailChangeMutation, RequestEmailChangeMutationVariables>;
export const RequestPhoneChangeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestPhoneChange"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RequestPhoneChangeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestPhoneChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"request"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"resendAvailableAt"}}]}}]}}]}}]} as unknown as DocumentNode<RequestPhoneChangeMutation, RequestPhoneChangeMutationVariables>;
export const ConfirmPhoneChangeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmPhoneChange"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmPhoneChangeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmPhoneChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"phone"}}]}}]}}]} as unknown as DocumentNode<ConfirmPhoneChangeMutation, ConfirmPhoneChangeMutationVariables>;
export const ConfirmEmailChangeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ConfirmEmailChange"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ConfirmEmailChangeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"confirmEmailChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"email"}}]}}]}}]} as unknown as DocumentNode<ConfirmEmailChangeMutation, ConfirmEmailChangeMutationVariables>;
export const LinkGoogleIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"LinkGoogleIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LinkGoogleIdentityInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linkGoogleIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identity"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"phone"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]}}]} as unknown as DocumentNode<LinkGoogleIdentityMutation, LinkGoogleIdentityMutationVariables>;
export const LinkFacebookIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"LinkFacebookIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LinkFacebookIdentityInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linkFacebookIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identity"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"phone"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]}}]} as unknown as DocumentNode<LinkFacebookIdentityMutation, LinkFacebookIdentityMutationVariables>;
export const LinkAppleIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"LinkAppleIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"LinkAppleIdentityInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linkAppleIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identity"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"provider"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"phone"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]}}]} as unknown as DocumentNode<LinkAppleIdentityMutation, LinkAppleIdentityMutationVariables>;
export const UnlinkIdentityDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UnlinkIdentity"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UnlinkIdentityInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unlinkIdentity"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ok"}}]}}]}}]} as unknown as DocumentNode<UnlinkIdentityMutation, UnlinkIdentityMutationVariables>;
export const DeleteAccountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteAccount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteAccountInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteAccount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletion"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"purgeAt"}}]}}]}}]}}]} as unknown as DocumentNode<DeleteAccountMutation, DeleteAccountMutationVariables>;
export const MyDataExportDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyDataExport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDataExport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dataExport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"requestedAt"}},{"kind":"Field","name":{"kind":"Name","value":"readyAt"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<MyDataExportQuery, MyDataExportQueryVariables>;
export const RequestDataExportDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RequestDataExport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"requestDataExport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dataExport"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"requestedAt"}},{"kind":"Field","name":{"kind":"Name","value":"readyAt"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}}]}}]} as unknown as DocumentNode<RequestDataExportMutation, RequestDataExportMutationVariables>;
export const DownloadDataExportDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DownloadDataExport"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DownloadDataExportInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"downloadDataExport"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]} as unknown as DocumentNode<DownloadDataExportMutation, DownloadDataExportMutationVariables>;