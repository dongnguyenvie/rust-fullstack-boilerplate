/* eslint-disable */
import { AdminMetric } from '@repo/core';
import { AdminStatus } from '@repo/core';
import { AppealDecision } from '@repo/core';
import { AppealStatus } from '@repo/core';
import { AuthProvider } from '@repo/core';
import { CallEndReason } from '@repo/core';
import { CallEventType } from '@repo/core';
import { CallStatus } from '@repo/core';
import { CampaignSegment } from '@repo/core';
import { CampaignStatus } from '@repo/core';
import { ClearableField } from '@repo/core';
import { ConsumableKind } from '@repo/core';
import { ContactKind } from '@repo/core';
import { DataExportStatus } from '@repo/core';
import { DevicePlatform } from '@repo/core';
import { Diet } from '@repo/core';
import { DismissReason } from '@repo/core';
import { Drinking } from '@repo/core';
import { EntitlementSource } from '@repo/core';
import { EntitlementStatus } from '@repo/core';
import { FacebookTokenKind } from '@repo/core';
import { FileFeatureType } from '@repo/core';
import { FileStatus } from '@repo/core';
import { Gender } from '@repo/core';
import { LegalDocumentType } from '@repo/core';
import { LookingFor } from '@repo/core';
import { MarketingConsentSource } from '@repo/core';
import { MemberConsentSource } from '@repo/core';
import { MemberStatus } from '@repo/core';
import { MemberVerificationStatus } from '@repo/core';
import { MessageKind } from '@repo/core';
import { MessageStatus } from '@repo/core';
import { MetricAggregation } from '@repo/core';
import { ModerationActionType } from '@repo/core';
import { ModerationDecision } from '@repo/core';
import { ModerationPriority } from '@repo/core';
import { OAuthClient } from '@repo/core';
import { OnboardingStep } from '@repo/core';
import { Pets } from '@repo/core';
import { PhotoModerationStatus } from '@repo/core';
import { PhotoReviewKind } from '@repo/core';
import { PhotoReviewStatus } from '@repo/core';
import { QueueItemType } from '@repo/core';
import { Religion } from '@repo/core';
import { ReportContext } from '@repo/core';
import { ReportDecision } from '@repo/core';
import { ReportReason } from '@repo/core';
import { ReportResolution } from '@repo/core';
import { ReportStatus } from '@repo/core';
import { Smoking } from '@repo/core';
import { SubscriptionStore } from '@repo/core';
import { SubscriptionTier } from '@repo/core';
import { SupportCategory } from '@repo/core';
import { SupportRequestStatus } from '@repo/core';
import { SwipeAction } from '@repo/core';
import { UserFlagType } from '@repo/core';
import { VerificationMethod } from '@repo/core';
import { VerificationPose } from '@repo/core';
import { Workout } from '@repo/core';
import { Zodiac } from '@repo/core';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  /** Calendar day YYYY-MM-DD, without time or timezone. */
  CalendarDate: { input: any; output: any };
  /** Absolute instant. Input requires Z or an explicit offset; output is ISO 8601 UTC. */
  DateTime: { input: string; output: string };
  /** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSON: { input: unknown; output: unknown };
};

export type AcceptConsentInput = {
  privacyVersion: Scalars['String']['input'];
  termsVersion: Scalars['String']['input'];
};

export type AcceptConsentOutput = {
  ok: Scalars['Boolean']['output'];
};

export type AccountDeletion = {
  deletedAt: Scalars['DateTime']['output'];
  purgeAt: Scalars['DateTime']['output'];
};

export type AcknowledgeModerationNoticeInput = {
  id: Scalars['ID']['input'];
};

export type AcknowledgeModerationNoticeOutput = {
  ok: Scalars['Boolean']['output'];
};

export type ActivateBoostOutput = {
  boost: BoostStatus;
};

export type ActiveCallOutput = {
  call?: Maybe<Call>;
};

export type AdminAccount = {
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
  accounts: Array<AdminAccount>;
};

export type AdminActivityCounts = {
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
  entry: BanEntry;
};

export type AdminAppConfigOutput = {
  appConfig: AppConfig;
};

export type AdminAppealQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  status?: InputMaybe<AppealStatus>;
};

export type AdminAppealQueueOutput = {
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
  data: Array<AuditLogEntry>;
  pageInfo: PageInfo;
};

export type AdminAuthPayload = {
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
  data: Array<BanEntry>;
  pageInfo: PageInfo;
};

export type AdminCampaign = {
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
  count: Scalars['Int']['output'];
};

export type AdminCampaignInput = {
  id: Scalars['ID']['input'];
};

export type AdminCampaignOutput = {
  campaign: AdminCampaign;
};

export type AdminCampaignPreviewInput = {
  id: Scalars['ID']['input'];
  locale: Locale;
};

export type AdminCampaignPreviewOutput = {
  html: Scalars['String']['output'];
  subject: Scalars['String']['output'];
};

export type AdminCampaignsInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type AdminCampaignsOutput = {
  data: Array<AdminCampaign>;
  pageInfo: PageInfo;
};

export type AdminCancelCampaignInput = {
  id: Scalars['ID']['input'];
};

export type AdminCancelCampaignOutput = {
  campaign: AdminCampaign;
};

export type AdminChangePasswordInput = {
  currentPassword: Scalars['String']['input'];
  newPassword: Scalars['String']['input'];
};

export type AdminChangePasswordOutput = {
  ok: Scalars['Boolean']['output'];
};

export type AdminClaimQueueItemInput = {
  id: Scalars['ID']['input'];
  type: QueueItemType;
};

export type AdminClaimQueueItemOutput = {
  claim: QueueClaim;
};

export type AdminCloseSupportRequestInput = {
  id: Scalars['ID']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  replyToMember?: InputMaybe<Scalars['Boolean']['input']>;
};

export type AdminCloseSupportRequestOutput = {
  request: SupportRequest;
};

export type AdminConfirmTotpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
};

export type AdminConfirmTotpOutput = {
  session: AdminAuthPayload;
};

export type AdminCreateAccountInput = {
  email: Scalars['String']['input'];
  role: RoleName;
};

export type AdminCreateAccountOutput = {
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
  promoCode: PromoCode;
};

export type AdminDecideBanAppealInput = {
  appealId: Scalars['ID']['input'];
  decision: AppealDecision;
  note: Scalars['String']['input'];
};

export type AdminDecideBanAppealOutput = {
  appeal: AppealQueueItem;
};

export type AdminDisableAccountInput = {
  adminId: Scalars['String']['input'];
};

export type AdminDisableAccountOutput = {
  account: AdminAccount;
};

export type AdminDiscoverySummary = {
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
  flag: FlagQueueItem;
};

export type AdminEnableAccountInput = {
  adminId: Scalars['String']['input'];
};

export type AdminEnableAccountOutput = {
  account: AdminAccount;
};

export type AdminFlagInfo = {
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
  data: Array<FlagQueueItem>;
  pageInfo: PageInfo;
};

export type AdminMe = {
  email: Scalars['String']['output'];
  id: Scalars['String']['output'];
  mustChangePassword: Scalars['Boolean']['output'];
  permissions: Array<Scalars['String']['output']>;
  role: Scalars['String']['output'];
  totpEnabled: Scalars['Boolean']['output'];
};

export type AdminMeOutput = {
  admin: AdminMe;
};

export { AdminMetric };

export type AdminMetricPoint = {
  date: Scalars['CalendarDate']['output'];
  value: Scalars['Float']['output'];
};

export type AdminMetricResult = {
  aggregation: MetricAggregation;
  metric: AdminMetric;
  platformApplied: Scalars['Boolean']['output'];
  series: Array<AdminMetricSeries>;
};

export type AdminMetricSeries = {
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
  action: ModerationAction;
};

export type AdminModerationActionsInput = {
  userId: Scalars['ID']['input'];
};

export type AdminModerationActionsOutput = {
  actions: Array<ModerationAction>;
};

export type AdminModerationEvent = {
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
  counts: ModerationQueueCounts;
};

export type AdminPhotoInfo = {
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
  data: Array<PhotoQueueItem>;
  pageInfo: PageInfo;
};

export type AdminProfileInfo = {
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
  promoCodes: Array<PromoCode>;
};

export type AdminPublishLegalDocumentInput = {
  content: Scalars['String']['input'];
  locale: Locale;
  type: LegalDocumentType;
  version: Scalars['String']['input'];
};

export type AdminPublishLegalDocumentOutput = {
  document: LegalDocument;
};

export type AdminRefreshInput = {
  refreshToken: Scalars['String']['input'];
};

export type AdminRefreshOutput = {
  session: AdminAuthPayload;
};

export type AdminReleaseQueueItemInput = {
  id: Scalars['ID']['input'];
  type: QueueItemType;
};

export type AdminReleaseQueueItemOutput = {
  ok: Scalars['Boolean']['output'];
};

export type AdminRemoveBanEntryInput = {
  id: Scalars['ID']['input'];
  note: Scalars['String']['input'];
};

export type AdminRemoveBanEntryOutput = {
  ok: Scalars['Boolean']['output'];
};

export type AdminReportInfo = {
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
  report: ReportDetail;
};

export type AdminReportQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  reason?: InputMaybe<ReportReason>;
  status?: InputMaybe<ReportStatus>;
};

export type AdminReportQueueOutput = {
  data: Array<ReportQueueItem>;
  pageInfo: PageInfo;
};

export type AdminResetTotpInput = {
  adminId: Scalars['String']['input'];
};

export type AdminResetTotpOutput = {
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
  report: ReportQueueItem;
};

export type AdminReviewPhotoInput = {
  decision: ModerationDecision;
  reason?: InputMaybe<Scalars['String']['input']>;
  reviewId: Scalars['ID']['input'];
};

export type AdminReviewPhotoOutput = {
  item: PhotoQueueItem;
};

export type AdminReviewVerificationInput = {
  decision: ModerationDecision;
  reason?: InputMaybe<Scalars['String']['input']>;
  requestId: Scalars['ID']['input'];
};

export type AdminReviewVerificationOutput = {
  item: VerificationQueueItem;
};

export type AdminSanction = {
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
  campaign: AdminCampaign;
};

export type AdminSessionInfo = {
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
  account: AdminAccount;
};

export type AdminSetPromoCodeActiveInput = {
  active: Scalars['Boolean']['input'];
  id: Scalars['String']['input'];
};

export type AdminSetPromoCodeActiveOutput = {
  promoCode: PromoCode;
};

export type AdminSetupTotpInput = {
  challengeId: Scalars['String']['input'];
};

export type AdminSetupTotpOutput = {
  otpauthUri: Scalars['String']['output'];
  secret: Scalars['String']['output'];
};

export type AdminSignInInput = {
  email: Scalars['String']['input'];
  password: Scalars['String']['input'];
};

export type AdminSignInMethod = {
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  provider: Scalars['String']['output'];
};

export type AdminSignInOutput = {
  challengeId: Scalars['String']['output'];
  totpRequired: Scalars['Boolean']['output'];
  totpSetupRequired: Scalars['Boolean']['output'];
};

export type AdminSignOutOutput = {
  ok: Scalars['Boolean']['output'];
};

export { AdminStatus };

export type AdminSubscriptionInfo = {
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
  data: Array<SupportRequest>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type AdminTestSendCampaignInput = {
  id: Scalars['ID']['input'];
  locale: Locale;
};

export type AdminTestSendCampaignOutput = {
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
  campaign: AdminCampaign;
};

export type AdminUserDetail = {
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
  data: Array<AdminUserListItem>;
  pageInfo: PageInfo;
};

export type AdminVerificationQueueInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type AdminVerificationQueueOutput = {
  data: Array<VerificationQueueItem>;
  pageInfo: PageInfo;
};

export type AdminVerifyTotpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
};

export type AdminVerifyTotpOutput = {
  session: AdminAuthPayload;
};

export type AnswerCallInput = {
  callId: Scalars['ID']['input'];
};

export type AnswerCallOutput = {
  call: Call;
};

export type AppConfig = {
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
  forceUpdate: Scalars['Boolean']['output'];
  maintenance: Maintenance;
  softUpdate: Scalars['Boolean']['output'];
  storeUrl?: Maybe<Scalars['String']['output']>;
};

export { AppealDecision };

export type AppealQueueItem = {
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
  createdAt: Scalars['DateTime']['output'];
  details?: Maybe<Scalars['String']['output']>;
  evidenceCount: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  reasons: Array<ReportReason>;
  resolution?: Maybe<Scalars['String']['output']>;
  status: ReportStatus;
};

export { AppealStatus };

export type AppealedAction = {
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
  invite: MyInvite;
};

export type AuditLogEntry = {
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
  accessToken: Scalars['String']['output'];
  accessTokenExpiresAt: Scalars['DateTime']['output'];
  isNewUser: Scalars['Boolean']['output'];
  needsConsent: Scalars['Boolean']['output'];
  refreshToken: Scalars['String']['output'];
  user: AuthUser;
};

export { AuthProvider };

export type AuthUser = {
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  name?: Maybe<Scalars['String']['output']>;
  status: MemberStatus;
};

export type Balances = {
  boosts: Scalars['Int']['output'];
  superLikes: Scalars['Int']['output'];
};

export type BanAppeal = {
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  sanctionType: ModerationActionType;
  status: AppealStatus;
};

export type BanEntry = {
  actionId?: Maybe<Scalars['ID']['output']>;
  actorEmail?: Maybe<Scalars['String']['output']>;
  actorId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  hashPrefix: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  kind: BanEntryKind;
  reason: Scalars['String']['output'];
  userId?: Maybe<Scalars['ID']['output']>;
};

/** Identity kind behind a ban-list hash (ACC-70) */
export enum BanEntryKind {
  EMAIL = 'EMAIL',
  PHONE = 'PHONE',
  PROVIDER_SUBJECT = 'PROVIDER_SUBJECT',
}

export type BlockUserInput = {
  userId: Scalars['ID']['input'];
};

export type BlockUserOutput = {
  ok: Scalars['Boolean']['output'];
};

export type BoostRun = {
  endsAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  likes: Scalars['Int']['output'];
  startsAt: Scalars['DateTime']['output'];
  views: Scalars['Int']['output'];
};

export type BoostStatus = {
  active?: Maybe<BoostRun>;
  balance: Scalars['Int']['output'];
  monthlyAllowance: Scalars['Int']['output'];
  remaining: Scalars['Int']['output'];
  resetsAt?: Maybe<Scalars['DateTime']['output']>;
  summary?: Maybe<BoostRun>;
};

export type Call = {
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
  call?: Maybe<Call>;
  conversationId: Scalars['ID']['output'];
  type: CallEventType;
  videoCalls?: Maybe<VideoCallSettings>;
};

export { CallEndReason };

export { CallEventType };

export type CallJoin = {
  expiresAt: Scalars['DateTime']['output'];
  provider: Scalars['String']['output'];
  room: Scalars['String']['output'];
  token: Scalars['String']['output'];
  url?: Maybe<Scalars['String']['output']>;
};

export type CallLog = {
  durationS?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  status: CallStatus;
};

export { CallStatus };

export { CampaignSegment };

export type CampaignStats = {
  failed: Scalars['Int']['output'];
  opened: Scalars['Int']['output'];
  queued: Scalars['Int']['output'];
  recipients: Scalars['Int']['output'];
  sent: Scalars['Int']['output'];
  skipped: Scalars['Int']['output'];
};

export { CampaignStatus };

export type ChatConversation = {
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
  passport: PassportStatus;
};

export { ClearableField };

export type CompleteOnboardingOutput = {
  me: Me;
};

export type ConfirmBirthdayInput = {
  birthday: Scalars['CalendarDate']['input'];
};

export type ConfirmBirthdayOutput = {
  me: Me;
};

export type ConfirmEmailChangeInput = {
  code: Scalars['String']['input'];
};

export type ConfirmEmailChangeOutput = {
  email: Scalars['String']['output'];
};

export type ConfirmFileUploadInput = {
  id: Scalars['String']['input'];
};

export type ConfirmFileUploadOutput = {
  file: File;
};

export type ConfirmPhoneChangeInput = {
  code: Scalars['String']['input'];
};

export type ConfirmPhoneChangeOutput = {
  phone: Scalars['String']['output'];
};

export type ConfirmPhotoUploadInput = {
  height: Scalars['Int']['input'];
  position?: InputMaybe<Scalars['Int']['input']>;
  uploadId: Scalars['ID']['input'];
  width: Scalars['Int']['input'];
};

export type ConfirmPhotoUploadOutput = {
  photo: Photo;
};

export type ConfirmSupportScreenshotUploadInput = {
  id: Scalars['ID']['input'];
};

export type ConfirmSupportScreenshotUploadOutput = {
  file: File;
};

export type ConfirmVideoUploadInput = {
  durationMs: Scalars['Int']['input'];
  height: Scalars['Int']['input'];
  uploadId: Scalars['ID']['input'];
  width: Scalars['Int']['input'];
};

export type ConfirmVideoUploadOutput = {
  video: ProfileVideo;
};

export type ConnectSpotifyInput = {
  client: OAuthClient;
};

export type ConnectSpotifyOutput = {
  url: Scalars['String']['output'];
};

export type ConsentInput = {
  privacyVersion: Scalars['String']['input'];
  termsVersion: Scalars['String']['input'];
};

export { ConsumableKind };

export type ConsumableProduct = {
  kind: ConsumableKind;
  productId: Scalars['String']['output'];
  quantity: Scalars['Int']['output'];
};

export type ConsumableProductsOutput = {
  products: Array<ConsumableProduct>;
};

export type ContactBlockConfigOutput = {
  maxHashes: Scalars['Int']['output'];
  pepper: Scalars['String']['output'];
  pepperVersion: Scalars['String']['output'];
};

export type ContactBlockSummary = {
  count: Scalars['Int']['output'];
  pepperVersion?: Maybe<Scalars['String']['output']>;
  syncedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type ContactBlocksOutput = {
  summary: ContactBlockSummary;
};

export type ContactChangeRequest = {
  expiresAt: Scalars['DateTime']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
};

export type ContactHashInput = {
  hash: Scalars['String']['input'];
  kind: ContactKind;
};

export { ContactKind };

export type ConversationInput = {
  conversationId: Scalars['ID']['input'];
};

export type ConversationOutput = {
  conversation: ChatConversation;
};

export type ConversationReadInput = {
  conversationId: Scalars['ID']['input'];
};

export type ConversationReadOutput = {
  receipt: ConversationReadReceipt;
};

export type ConversationReadReceipt = {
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
  data: Array<ChatConversation>;
  pageInfo: PageInfo;
};

export type CreateChatPhotoUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateChatPhotoUploadOutput = {
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type CreateChatVoiceUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateChatVoiceUploadOutput = {
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type CreatePhotoUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreatePhotoUploadOutput = {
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
  upload: PresignedUpload;
};

export type CreateSupportScreenshotUploadInput = {
  contentType: Scalars['String']['input'];
  fileSize: Scalars['Int']['input'];
  filename: Scalars['String']['input'];
};

export type CreateSupportScreenshotUploadOutput = {
  upload: PresignedUpload;
};

export type CreateVerificationUploadInput = {
  contentType: Scalars['String']['input'];
  requestId: Scalars['ID']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateVerificationUploadOutput = {
  upload: VerificationUpload;
};

export type CreateVideoUploadInput = {
  contentType: Scalars['String']['input'];
  durationMs: Scalars['Int']['input'];
  sizeBytes: Scalars['Int']['input'];
};

export type CreateVideoUploadOutput = {
  upload: MediaUpload;
};

export type DataExport = {
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  readyAt?: Maybe<Scalars['DateTime']['output']>;
  requestedAt: Scalars['DateTime']['output'];
  status: DataExportStatus;
};

export { DataExportStatus };

export type DeckCard = {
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
  age: Scalars['Boolean']['output'];
  distance: Scalars['Boolean']['output'];
};

export type DeclineCallInput = {
  callId: Scalars['ID']['input'];
};

export type DeclineCallOutput = {
  call: Call;
};

export type DeleteAccountInput = {
  reason?: InputMaybe<Scalars['String']['input']>;
};

export type DeleteAccountOutput = {
  deletion: AccountDeletion;
};

export type DeletePhotoInput = {
  id: Scalars['ID']['input'];
};

export type DeletePhotoOutput = {
  ok: Scalars['Boolean']['output'];
};

export type DeleteVideoOutput = {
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
  ok: Scalars['Boolean']['output'];
};

export type DiscoveryDeckInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type DiscoveryDeckOutput = {
  cards: Array<DeckCard>;
  exhausted: Scalars['Boolean']['output'];
  pageInfo: PageInfo;
  paused: Scalars['Boolean']['output'];
  widened?: Maybe<DeckWidened>;
};

export type DiscoverySettings = {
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
  boost: BoostStatus;
};

export { DismissReason };

export type DownloadDataExportInput = {
  id: Scalars['ID']['input'];
};

export type DownloadDataExportOutput = {
  url: Scalars['String']['output'];
};

export { Drinking };

export type EndCallInput = {
  callId: Scalars['ID']['input'];
};

export type EndCallOutput = {
  call: Call;
};

export { EntitlementSource };

export { EntitlementStatus };

export type EvidencePhoto = {
  photoId?: Maybe<Scalars['ID']['output']>;
  url: Scalars['String']['output'];
};

export type ExploreDeckInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
  theme: Scalars['String']['input'];
};

export type ExploreDeckOutput = {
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
  match: Match;
};

export { FacebookTokenKind };

export type File = {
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
  height: Scalars['Int']['output'];
  id: Scalars['String']['output'];
  stillUrl: Scalars['String']['output'];
  title: Scalars['String']['output'];
  url: Scalars['String']['output'];
  width: Scalars['Int']['output'];
};

export type Icebreaker = {
  key: Scalars['String']['output'];
  text: Scalars['String']['output'];
};

export type IcebreakersInput = {
  conversationId: Scalars['ID']['input'];
  locale?: InputMaybe<Scalars['String']['input']>;
};

export type IcebreakersOutput = {
  icebreakers: Array<Icebreaker>;
};

export type JoinCallInput = {
  callId: Scalars['ID']['input'];
};

export type JoinCallOutput = {
  call: Call;
};

export type KeepCallAliveInput = {
  callId: Scalars['ID']['input'];
};

export type KeepCallAliveOutput = {
  ok: Scalars['Boolean']['output'];
};

export type LegalDocument = {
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
  document?: Maybe<LegalDocument>;
};

export { LegalDocumentType };

export type LegalDocumentVersion = {
  publishedAt?: Maybe<Scalars['DateTime']['output']>;
  type: LegalDocumentType;
  version?: Maybe<Scalars['String']['output']>;
};

export type LegalDocumentVersionsOutput = {
  versions: Array<LegalDocumentVersion>;
};

export type LikePreview = {
  imageUrl?: Maybe<Scalars['String']['output']>;
};

export type LikesYouInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type LikesYouOutput = {
  count: Scalars['Int']['output'];
  pageInfo: PageInfo;
  previews: Array<LikePreview>;
  profiles: Array<LikesYouProfile>;
  unlocked: Scalars['Boolean']['output'];
};

export type LikesYouProfile = {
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
  identity: MemberIdentity;
};

export type LinkFacebookIdentityInput = {
  kind: FacebookTokenKind;
  nonce?: InputMaybe<Scalars['String']['input']>;
  token: Scalars['String']['input'];
};

export type LinkFacebookIdentityOutput = {
  identity: MemberIdentity;
};

export type LinkGoogleIdentityInput = {
  idToken: Scalars['String']['input'];
};

export type LinkGoogleIdentityOutput = {
  identity: MemberIdentity;
};

/** UI and email language */
export enum Locale {
  EN = 'EN',
  VI = 'VI',
}

export { LookingFor };

export type Maintenance = {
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
  receipt: ConversationReadReceipt;
};

export type MarkMatchSeenInput = {
  matchId: Scalars['ID']['input'];
};

export type MarkMatchSeenOutput = {
  ok: Scalars['Boolean']['output'];
};

export { MarketingConsentSource };

export type MarketingEmailConsent = {
  changedAt?: Maybe<Scalars['DateTime']['output']>;
  optIn: Scalars['Boolean']['output'];
  source?: Maybe<MarketingConsentSource>;
};

export type MarketingEmailConsentOutput = {
  consent: MarketingEmailConsent;
};

export type Match = {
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
  match: Match;
};

export type MatchInput = {
  id: Scalars['ID']['input'];
};

export type MatchOutput = {
  match: Match;
};

export type MatchRemovedOutput = {
  matchId: Scalars['ID']['output'];
};

export type MatchesInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type MatchesOutput = {
  data: Array<Match>;
  pageInfo: PageInfo;
};

export type Me = {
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
  me: Me;
};

export type MediaUpload = {
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export { MemberConsentSource };

export type MemberIdentity = {
  createdAt: Scalars['DateTime']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  phone?: Maybe<Scalars['String']['output']>;
  provider: AuthProvider;
};

export type MemberSession = {
  createdAt: Scalars['DateTime']['output'];
  deviceId: Scalars['String']['output'];
  deviceName?: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  isCurrent: Scalars['Boolean']['output'];
  lastUsedAt: Scalars['DateTime']['output'];
  platform: DevicePlatform;
};

export { MemberStatus };

export { MemberVerificationStatus };

export type MessageAddedInput = {
  conversationId?: InputMaybe<Scalars['ID']['input']>;
};

export type MessageAddedOutput = {
  message: ChatMessage;
};

export { MessageKind };

export { MessageStatus };

export type MessageUnsentInput = {
  conversationId?: InputMaybe<Scalars['ID']['input']>;
};

export type MessageUnsentOutput = {
  message: ChatMessage;
};

export type MessagesInput = {
  after?: InputMaybe<Scalars['ID']['input']>;
  before?: InputMaybe<Scalars['ID']['input']>;
  conversationId: Scalars['ID']['input'];
  first?: InputMaybe<Scalars['Int']['input']>;
};

export type MessagesOutput = {
  data: Array<ChatMessage>;
  pageInfo: PageInfo;
};

export { MetricAggregation };

export type ModerationAction = {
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

export { ModerationActionType };

export { ModerationDecision };

export type ModerationNotice = {
  createdAt: Scalars['DateTime']['output'];
  field?: Maybe<ClearableField>;
  id: Scalars['ID']['output'];
  type: ModerationActionType;
};

export { ModerationPriority };

export type ModerationQueueCounts = {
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
  balances: Balances;
};

export type MyBoostOutput = {
  boost: BoostStatus;
};

export type MyCardPreviewOutput = {
  card: DeckCard;
};

export type MyConnectedAccountsOutput = {
  spotify?: Maybe<MySpotify>;
};

export type MyDataExportOutput = {
  dataExport?: Maybe<DataExport>;
};

export type MyDiscoverySettingsOutput = {
  settings: DiscoverySettings;
};

export type MyIdentitiesOutput = {
  identities: Array<MemberIdentity>;
};

export type MyInvite = {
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
  invite: MyInvite;
};

export type MyModerationNoticesOutput = {
  notices: Array<ModerationNotice>;
};

export type MyPassportOutput = {
  passport: PassportStatus;
};

export type MyPhotosOutput = {
  photos: Array<Photo>;
};

export type MyProfile = {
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
  profile: MyProfile;
};

export type MySessionsOutput = {
  sessions: Array<MemberSession>;
};

export type MySpotify = {
  anthem?: Maybe<SpotifyTrack>;
  connectedAt: Scalars['DateTime']['output'];
  displayName?: Maybe<Scalars['String']['output']>;
  topArtists: Array<SpotifyArtist>;
};

export type MySubscription = {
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
  subscription: MySubscription;
};

export type MyVerification = {
  attemptsLeft: Scalars['Int']['output'];
  badge: Scalars['Boolean']['output'];
  reason?: Maybe<Scalars['String']['output']>;
  status: MemberVerificationStatus;
  verifiedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type MyVerificationOutput = {
  verification: MyVerification;
};

export type MyVideoOutput = {
  video?: Maybe<ProfileVideo>;
};

export type NotificationPreferences = {
  accountUpdates: Scalars['Boolean']['output'];
  newMatch: Scalars['Boolean']['output'];
  newMessage: Scalars['Boolean']['output'];
  superLike: Scalars['Boolean']['output'];
};

export type NotificationPreferencesOutput = {
  preferences: NotificationPreferences;
};

export { OAuthClient };

export type OnboardingStatus = {
  completed: Scalars['Boolean']['output'];
  nextStep: OnboardingStep;
};

export { OnboardingStep };

export type OtpChallenge = {
  challengeId: Scalars['String']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
};

export type PageInfo = {
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  startCursor?: Maybe<Scalars['String']['output']>;
};

export type PassportStatus = {
  active?: Maybe<Place>;
  canUsePassport: Scalars['Boolean']['output'];
  recent: Array<Place>;
  setAt?: Maybe<Scalars['DateTime']['output']>;
};

export type PauseProfileOutput = {
  profile: MyProfile;
};

export { Pets };

export type PhoneCountriesOutput = {
  countries: Array<PhoneCountry>;
};

export type PhoneCountry = {
  code: Scalars['String']['output'];
  dialCode: Scalars['String']['output'];
};

export type Photo = {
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
  confidence: Scalars['Float']['output'];
  name: Scalars['String']['output'];
  parent: Scalars['String']['output'];
};

export { PhotoModerationStatus };

export type PhotoQueueItem = {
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

export { PhotoReviewKind };

export { PhotoReviewStatus };

export type Place = {
  countryCode: Scalars['String']['output'];
  countryName: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type PresignedUpload = {
  expiresAt: Scalars['DateTime']['output'];
  expiresIn: Scalars['Int']['output'];
  file: File;
  uploadUrl: Scalars['String']['output'];
};

export type ProfileInput = {
  userId: Scalars['ID']['input'];
};

export type ProfileOutput = {
  profile: PublicProfile;
};

export type ProfilePromptAnswer = {
  answer: Scalars['String']['output'];
  key: Scalars['String']['output'];
};

export type ProfilePromptInput = {
  answer: Scalars['String']['input'];
  key: Scalars['String']['input'];
};

export type ProfileVideo = {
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
  anthem?: Maybe<SpotifyTrack>;
  topArtists: Array<SpotifyArtist>;
};

export type Query = {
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
  claimedAt: Scalars['DateTime']['output'];
  expiresAt: Scalars['DateTime']['output'];
  itemId: Scalars['ID']['output'];
  itemType: QueueItemType;
  moderatorId: Scalars['ID']['output'];
  moderatorName: Scalars['String']['output'];
};

export { QueueItemType };

export type RedeemPromoCodeInput = {
  code: Scalars['String']['input'];
};

export type RedeemPromoCodeOutput = {
  subscription: MySubscription;
};

export type RefreshSessionInput = {
  deviceId: Scalars['String']['input'];
  refreshToken: Scalars['String']['input'];
};

export type RefreshSessionOutput = {
  session: AuthPayload;
};

export type RegisterPushTokenInput = {
  deviceId: Scalars['String']['input'];
  platform: DevicePlatform;
  token: Scalars['String']['input'];
};

export type RegisterPushTokenOutput = {
  ok: Scalars['Boolean']['output'];
};

export { Religion };

export type RemoveAllContactBlocksOutput = {
  ok: Scalars['Boolean']['output'];
};

export type ReorderPhotosInput = {
  photoIds: Array<Scalars['ID']['input']>;
};

export type ReorderPhotosOutput = {
  photos: Array<Photo>;
};

export { ReportContext };

export { ReportDecision };

export type ReportDetail = {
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
  chatPhotos: Array<EvidencePhoto>;
  chatSnapshot?: Maybe<Scalars['JSON']['output']>;
  chatVoices: Array<EvidencePhoto>;
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  photos: Array<EvidencePhoto>;
  profileSnapshot?: Maybe<Scalars['JSON']['output']>;
};

export type ReportQueueItem = {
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

export { ReportReason };

export { ReportResolution };

export { ReportStatus };

export type ReportStatusCount = {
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
  ok: Scalars['Boolean']['output'];
};

export type ReportableContact = {
  endedAt: Scalars['DateTime']['output'];
  firstName?: Maybe<Scalars['String']['output']>;
  matchId: Scalars['ID']['output'];
  matchedAt: Scalars['DateTime']['output'];
  photo?: Maybe<Photo>;
  userId: Scalars['ID']['output'];
};

export type ReportableContactsOutput = {
  contacts: Array<ReportableContact>;
};

export type RequestDataExportOutput = {
  dataExport: DataExport;
};

export type RequestEmailChangeInput = {
  locale?: InputMaybe<Locale>;
  newEmail: Scalars['String']['input'];
};

export type RequestEmailChangeOutput = {
  request: ContactChangeRequest;
};

export type RequestEmailOtpInput = {
  email: Scalars['String']['input'];
  locale?: Scalars['String']['input'];
};

export type RequestEmailOtpOutput = {
  challenge: OtpChallenge;
};

export type RequestPhoneChangeInput = {
  country?: InputMaybe<Scalars['String']['input']>;
  locale?: InputMaybe<Locale>;
  newPhone: Scalars['String']['input'];
};

export type RequestPhoneChangeOutput = {
  request: ContactChangeRequest;
};

export type RequestPhoneOtpInput = {
  country?: InputMaybe<Scalars['String']['input']>;
  locale?: Scalars['String']['input'];
  phone: Scalars['String']['input'];
};

export type RequestPhoneOtpOutput = {
  challenge: OtpChallenge;
};

export type RestoreAccountInput = {
  device: DeviceInput;
  restoreToken: Scalars['String']['input'];
};

export type RestoreAccountOutput = {
  session: AuthPayload;
};

export type RestorePurchasesInput = {
  purchaseTokens?: InputMaybe<Array<Scalars['String']['input']>>;
  signedTransactions?: InputMaybe<Array<Scalars['String']['input']>>;
  store: SubscriptionStore;
};

export type RestorePurchasesOutput = {
  subscription: MySubscription;
};

export type ResumeProfileOutput = {
  profile: MyProfile;
};

export type RevokeSessionInput = {
  id: Scalars['String']['input'];
};

export type RevokeSessionOutput = {
  ok: Scalars['Boolean']['output'];
};

export type RewindOutput = {
  limits: SwipeLimits;
  swipe: Swipe;
};

/** Admin account roles */
export enum RoleName {
  ADMIN = 'ADMIN',
  MODERATOR = 'MODERATOR',
}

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
  data: Array<Gif>;
  pageInfo: PageInfo;
};

export type SearchPlacesInput = {
  first?: Scalars['Int']['input'];
  query: Scalars['String']['input'];
};

export type SearchPlacesOutput = {
  places: Array<Place>;
};

export type SearchSpotifyTracksInput = {
  query: Scalars['String']['input'];
};

export type SearchSpotifyTracksOutput = {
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
  message: ChatMessage;
};

export type SentLike = {
  isSuperLike: Scalars['Boolean']['output'];
  likedAt: Scalars['DateTime']['output'];
  profile: PublicProfile;
};

export type SentLikesInput = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};

export type SentLikesOutput = {
  data: Array<SentLike>;
  pageInfo: PageInfo;
};

export type SetMarketingEmailOptInInput = {
  optIn: Scalars['Boolean']['input'];
  source: MemberConsentSource;
};

export type SetMarketingEmailOptInOutput = {
  consent: MarketingEmailConsent;
};

export type SetPassportLocationInput = {
  lat?: InputMaybe<Scalars['Float']['input']>;
  lng?: InputMaybe<Scalars['Float']['input']>;
  placeId?: InputMaybe<Scalars['ID']['input']>;
};

export type SetPassportLocationOutput = {
  passport: PassportStatus;
};

export type SetSpotifyAnthemInput = {
  trackId?: InputMaybe<Scalars['String']['input']>;
};

export type SetSpotifyAnthemOutput = {
  spotify: MySpotify;
};

export type SetTypingInput = {
  conversationId: Scalars['ID']['input'];
  isTyping: Scalars['Boolean']['input'];
};

export type SetTypingOutput = {
  ok: Scalars['Boolean']['output'];
};

export type SetVideoCallsInput = {
  conversationId: Scalars['ID']['input'];
  enabled: Scalars['Boolean']['input'];
};

export type SetVideoCallsOutput = {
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
  session: AuthPayload;
};

export type SignInWithGoogleInput = {
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
  idToken: Scalars['String']['input'];
};

export type SignInWithGoogleOutput = {
  session: AuthPayload;
};

export type SignOutEverywhereOutput = {
  ok: Scalars['Boolean']['output'];
};

export type SignOutOutput = {
  ok: Scalars['Boolean']['output'];
};

export { Smoking };

export type SpotifyArtist = {
  id: Scalars['ID']['output'];
  imageUrl?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  spotifyUrl: Scalars['String']['output'];
};

export type SpotifyTopTracksOutput = {
  tracks: Array<SpotifyTrack>;
};

export type SpotifyTrack = {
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
  call: Call;
};

export type StartVerificationOutput = {
  request: VerificationStart;
};

export type SubmitBanAppealInput = {
  appealToken: Scalars['String']['input'];
  locale?: InputMaybe<Scalars['String']['input']>;
  message: Scalars['String']['input'];
};

export type SubmitBanAppealOutput = {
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
  request: SupportRequest;
};

export type SubmitVerificationInput = {
  requestId: Scalars['ID']['input'];
};

export type SubmitVerificationOutput = {
  verification: MyVerification;
};

export type Subscription = {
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
  periodMonths: Scalars['Int']['output'];
  plan: SubscriptionTier;
  productId: Scalars['String']['output'];
};

export type SubscriptionProductsOutput = {
  products: Array<SubscriptionProduct>;
};

export { SubscriptionStore };

export { SubscriptionTier };

export { SupportCategory };

export type SupportRequest = {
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

export { SupportRequestStatus };

export type Swipe = {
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
  canRewind: Scalars['Boolean']['output'];
  likesRemaining?: Maybe<Scalars['Int']['output']>;
  likesResetAt?: Maybe<Scalars['DateTime']['output']>;
  superLikesBalance: Scalars['Int']['output'];
  superLikesRemaining?: Maybe<Scalars['Int']['output']>;
  superLikesResetAt: Scalars['DateTime']['output'];
};

export type SwipeLimitsOutput = {
  limits: SwipeLimits;
};

export type SwipeMatch = {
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
  limits: SwipeLimits;
  match?: Maybe<SwipeMatch>;
  swipe: Swipe;
};

export type SyncContactBlocksInput = {
  hashes: Array<ContactHashInput>;
  pepperVersion: Scalars['String']['input'];
};

export type SyncContactBlocksOutput = {
  summary: ContactBlockSummary;
};

export type TopPicksOutput = {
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
  data: Array<Gif>;
  pageInfo: PageInfo;
};

export type TypingChangedInput = {
  conversationId: Scalars['ID']['input'];
};

export type TypingChangedOutput = {
  conversationId: Scalars['ID']['output'];
  isTyping: Scalars['Boolean']['output'];
  userId: Scalars['ID']['output'];
};

export type UnlinkIdentityInput = {
  id: Scalars['String']['input'];
};

export type UnlinkIdentityOutput = {
  ok: Scalars['Boolean']['output'];
};

export type UnmatchInput = {
  matchId: Scalars['ID']['input'];
};

export type UnmatchOutput = {
  ok: Scalars['Boolean']['output'];
};

export type UnreadSummaryOutput = {
  conversations: Scalars['Int']['output'];
  messages: Scalars['Int']['output'];
};

export type UnregisterPushTokenInput = {
  token: Scalars['String']['input'];
};

export type UnregisterPushTokenOutput = {
  ok: Scalars['Boolean']['output'];
};

export type UnseenMatchesOutput = {
  matches: Array<Match>;
};

export type UnsendMessageInput = {
  messageId: Scalars['ID']['input'];
};

export type UnsendMessageOutput = {
  message: ChatMessage;
};

export type UnsubscribeMarketingEmailInput = {
  token: Scalars['String']['input'];
};

export type UnsubscribeMarketingEmailOutput = {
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
  settings: DiscoverySettings;
};

export type UpdateLocaleInput = {
  locale: Locale;
};

export type UpdateLocaleOutput = {
  me: Me;
};

export type UpdateLocationInput = {
  lat: Scalars['Float']['input'];
  lng: Scalars['Float']['input'];
  timeZone?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateLocationOutput = {
  me: Me;
};

export type UpdateNotificationPreferencesInput = {
  accountUpdates?: InputMaybe<Scalars['Boolean']['input']>;
  newMatch?: InputMaybe<Scalars['Boolean']['input']>;
  newMessage?: InputMaybe<Scalars['Boolean']['input']>;
  superLike?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateNotificationPreferencesOutput = {
  preferences: NotificationPreferences;
};

export type UpdateOnboardingInput = {
  firstName?: InputMaybe<Scalars['String']['input']>;
  gender?: InputMaybe<Gender>;
  interestedIn?: InputMaybe<Array<Gender>>;
};

export type UpdateOnboardingOutput = {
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
  profile: MyProfile;
};

export { UserFlagType };

export { VerificationMethod };

export type VerificationPhoto = {
  id: Scalars['ID']['output'];
  url: Scalars['String']['output'];
};

export { VerificationPose };

export type VerificationQueueItem = {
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
  id: Scalars['ID']['output'];
  pose: VerificationPose;
};

export type VerificationUpload = {
  expiresAt: Scalars['DateTime']['output'];
  uploadId: Scalars['ID']['output'];
  uploadUrl: Scalars['String']['output'];
};

export type VerifyAppStoreConsumableInput = {
  signedTransaction: Scalars['String']['input'];
};

export type VerifyAppStoreConsumableOutput = {
  balances: Balances;
};

export type VerifyAppStorePurchaseInput = {
  signedTransaction: Scalars['String']['input'];
};

export type VerifyAppStorePurchaseOutput = {
  subscription: MySubscription;
};

export type VerifyEmailOtpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
};

export type VerifyEmailOtpOutput = {
  session: AuthPayload;
};

export type VerifyPhoneOtpInput = {
  challengeId: Scalars['String']['input'];
  code: Scalars['String']['input'];
  consent?: InputMaybe<ConsentInput>;
  device: DeviceInput;
};

export type VerifyPhoneOtpOutput = {
  session: AuthPayload;
};

export type VerifyPlayConsumableInput = {
  productId: Scalars['String']['input'];
  purchaseToken: Scalars['String']['input'];
};

export type VerifyPlayConsumableOutput = {
  balances: Balances;
};

export type VerifyPlayPurchaseInput = {
  productId: Scalars['String']['input'];
  purchaseToken: Scalars['String']['input'];
};

export type VerifyPlayPurchaseOutput = {
  subscription: MySubscription;
};

export type VideoCallSettings = {
  mine: Scalars['Boolean']['output'];
  theirs: Scalars['Boolean']['output'];
  unlocked: Scalars['Boolean']['output'];
};

export { Workout };

export { Zodiac };

export type AppConfigFieldsFragment = {
  minVersionIos?: string | null;
  minVersionAndroid?: string | null;
  latestVersionIos?: string | null;
  latestVersionAndroid?: string | null;
  storeUrlIos?: string | null;
  storeUrlAndroid?: string | null;
  updatedAt: string;
  maintenance: {
    enabled: boolean;
    messageEn?: string | null;
    messageVi?: string | null;
    endsAt?: string | null;
  };
};

export type AdminAppConfigQueryVariables = Exact<{ [key: string]: never }>;

export type AdminAppConfigQuery = {
  adminAppConfig: {
    appConfig: {
      minVersionIos?: string | null;
      minVersionAndroid?: string | null;
      latestVersionIos?: string | null;
      latestVersionAndroid?: string | null;
      storeUrlIos?: string | null;
      storeUrlAndroid?: string | null;
      updatedAt: string;
      maintenance: {
        enabled: boolean;
        messageEn?: string | null;
        messageVi?: string | null;
        endsAt?: string | null;
      };
    };
  };
};

export type AdminUpdateAppConfigMutationVariables = Exact<{
  input: AdminUpdateAppConfigInput;
}>;

export type AdminUpdateAppConfigMutation = {
  adminUpdateAppConfig: {
    appConfig: {
      minVersionIos?: string | null;
      minVersionAndroid?: string | null;
      latestVersionIos?: string | null;
      latestVersionAndroid?: string | null;
      storeUrlIos?: string | null;
      storeUrlAndroid?: string | null;
      updatedAt: string;
      maintenance: {
        enabled: boolean;
        messageEn?: string | null;
        messageVi?: string | null;
        endsAt?: string | null;
      };
    };
  };
};

export type AdminLegalDocumentFieldsFragment = {
  id: string;
  type: LegalDocumentType;
  locale: Locale;
  version: string;
  content: string;
  publishedAt: string;
};

export type AdminLegalDocumentQueryVariables = Exact<{
  input: LegalDocumentInput;
}>;

export type AdminLegalDocumentQuery = {
  legalDocument: {
    document?: {
      id: string;
      type: LegalDocumentType;
      locale: Locale;
      version: string;
      content: string;
      publishedAt: string;
    } | null;
  };
};

export type AdminPublishLegalDocumentMutationVariables = Exact<{
  input: AdminPublishLegalDocumentInput;
}>;

export type AdminPublishLegalDocumentMutation = {
  adminPublishLegalDocument: {
    document: {
      id: string;
      type: LegalDocumentType;
      locale: Locale;
      version: string;
      content: string;
      publishedAt: string;
    };
  };
};

export type LegalDocumentVersionsQueryVariables = Exact<{ [key: string]: never }>;

export type LegalDocumentVersionsQuery = {
  legalDocumentVersions: { versions: Array<{ type: LegalDocumentType; version?: string | null }> };
};

export type GqlHealthQueryVariables = Exact<{ [key: string]: never }>;

export type GqlHealthQuery = { gqlHealth: string };

export type LegalDocumentQueryVariables = Exact<{
  input: LegalDocumentInput;
}>;

export type LegalDocumentQuery = {
  legalDocument: {
    document?: {
      id: string;
      type: LegalDocumentType;
      locale: Locale;
      version: string;
      content: string;
      publishedAt: string;
    } | null;
  };
};

export type AppStatusQueryVariables = Exact<{
  platform: DevicePlatform;
  version: Scalars['String']['input'];
}>;

export type AppStatusQuery = {
  appStatus: {
    maintenance: {
      enabled: boolean;
      messageEn?: string | null;
      messageVi?: string | null;
      endsAt?: string | null;
    };
  };
};

export type PlaceFieldsFragment = { id: string; name: string; countryCode: string; countryName: string };

export type PassportStatusFieldsFragment = {
  setAt?: string | null;
  canUsePassport: boolean;
  active?: { id: string; name: string; countryCode: string; countryName: string } | null;
  recent: Array<{ id: string; name: string; countryCode: string; countryName: string }>;
};

export type MyPassportQueryVariables = Exact<{ [key: string]: never }>;

export type MyPassportQuery = {
  myPassport: {
    passport: {
      setAt?: string | null;
      canUsePassport: boolean;
      active?: { id: string; name: string; countryCode: string; countryName: string } | null;
      recent: Array<{ id: string; name: string; countryCode: string; countryName: string }>;
    };
  };
};

export type SearchPlacesQueryVariables = Exact<{
  input: SearchPlacesInput;
}>;

export type SearchPlacesQuery = {
  searchPlaces: { places: Array<{ id: string; name: string; countryCode: string; countryName: string }> };
};

export type SetPassportLocationMutationVariables = Exact<{
  input: SetPassportLocationInput;
}>;

export type SetPassportLocationMutation = {
  setPassportLocation: {
    passport: {
      setAt?: string | null;
      canUsePassport: boolean;
      active?: { id: string; name: string; countryCode: string; countryName: string } | null;
      recent: Array<{ id: string; name: string; countryCode: string; countryName: string }>;
    };
  };
};

export type ClearPassportMutationVariables = Exact<{ [key: string]: never }>;

export type ClearPassportMutation = {
  clearPassport: {
    passport: {
      setAt?: string | null;
      canUsePassport: boolean;
      active?: { id: string; name: string; countryCode: string; countryName: string } | null;
      recent: Array<{ id: string; name: string; countryCode: string; countryName: string }>;
    };
  };
};

export type OnboardingMeFieldsFragment = {
  id: string;
  status: MemberStatus;
  firstName?: string | null;
  birthday?: any | null;
  birthdayConfirmedAt?: string | null;
  gender?: Gender | null;
  interestedIn: Array<Gender>;
  lat?: number | null;
  lng?: number | null;
  onboarding: { completed: boolean; nextStep: OnboardingStep };
};

export type OnboardingMeQueryVariables = Exact<{ [key: string]: never }>;

export type OnboardingMeQuery = {
  me: {
    me: {
      id: string;
      status: MemberStatus;
      firstName?: string | null;
      birthday?: any | null;
      birthdayConfirmedAt?: string | null;
      gender?: Gender | null;
      interestedIn: Array<Gender>;
      lat?: number | null;
      lng?: number | null;
      onboarding: { completed: boolean; nextStep: OnboardingStep };
    };
  };
};

export type UpdateOnboardingMutationVariables = Exact<{
  input: UpdateOnboardingInput;
}>;

export type UpdateOnboardingMutation = {
  updateOnboarding: {
    me: {
      id: string;
      status: MemberStatus;
      firstName?: string | null;
      birthday?: any | null;
      birthdayConfirmedAt?: string | null;
      gender?: Gender | null;
      interestedIn: Array<Gender>;
      lat?: number | null;
      lng?: number | null;
      onboarding: { completed: boolean; nextStep: OnboardingStep };
    };
  };
};

export type ConfirmBirthdayMutationVariables = Exact<{
  input: ConfirmBirthdayInput;
}>;

export type ConfirmBirthdayMutation = {
  confirmBirthday: {
    me: {
      id: string;
      status: MemberStatus;
      firstName?: string | null;
      birthday?: any | null;
      birthdayConfirmedAt?: string | null;
      gender?: Gender | null;
      interestedIn: Array<Gender>;
      lat?: number | null;
      lng?: number | null;
      onboarding: { completed: boolean; nextStep: OnboardingStep };
    };
  };
};

export type UpdateLocationMutationVariables = Exact<{
  input: UpdateLocationInput;
}>;

export type UpdateLocationMutation = {
  updateLocation: {
    me: {
      id: string;
      status: MemberStatus;
      firstName?: string | null;
      birthday?: any | null;
      birthdayConfirmedAt?: string | null;
      gender?: Gender | null;
      interestedIn: Array<Gender>;
      lat?: number | null;
      lng?: number | null;
      onboarding: { completed: boolean; nextStep: OnboardingStep };
    };
  };
};

export type CompleteOnboardingMutationVariables = Exact<{ [key: string]: never }>;

export type CompleteOnboardingMutation = {
  completeOnboarding: {
    me: {
      id: string;
      status: MemberStatus;
      firstName?: string | null;
      birthday?: any | null;
      birthdayConfirmedAt?: string | null;
      gender?: Gender | null;
      interestedIn: Array<Gender>;
      lat?: number | null;
      lng?: number | null;
      onboarding: { completed: boolean; nextStep: OnboardingStep };
    };
  };
};

export type ProfileMeFieldsFragment = {
  id: string;
  firstName?: string | null;
  birthday?: any | null;
  gender?: Gender | null;
  status: MemberStatus;
};

export type ProfileUpdateOnboardingMutationVariables = Exact<{
  input: UpdateOnboardingInput;
}>;

export type ProfileUpdateOnboardingMutation = {
  updateOnboarding: {
    me: {
      id: string;
      firstName?: string | null;
      birthday?: any | null;
      gender?: Gender | null;
      status: MemberStatus;
    };
  };
};

export type SettingsMeQueryVariables = Exact<{ [key: string]: never }>;

export type SettingsMeQuery = {
  me: { me: { id: string; email?: string | null; phone?: string | null; locale: Locale } };
  myIdentities: {
    identities: Array<{
      id: string;
      provider: AuthProvider;
      email?: string | null;
      phone?: string | null;
      createdAt: string;
    }>;
  };
  mySessions: {
    sessions: Array<{
      id: string;
      deviceName?: string | null;
      platform: DevicePlatform;
      lastUsedAt: string;
      createdAt: string;
      isCurrent: boolean;
    }>;
  };
};

export type UpdateLocaleMutationVariables = Exact<{
  input: UpdateLocaleInput;
}>;

export type UpdateLocaleMutation = { updateLocale: { me: { id: string; locale: Locale } } };

export type RequestEmailChangeMutationVariables = Exact<{
  input: RequestEmailChangeInput;
}>;

export type RequestEmailChangeMutation = {
  requestEmailChange: { request: { expiresAt: string; resendAvailableAt: string } };
};

export type ConfirmEmailChangeMutationVariables = Exact<{
  input: ConfirmEmailChangeInput;
}>;

export type ConfirmEmailChangeMutation = { confirmEmailChange: { email: string } };

export type RequestPhoneChangeMutationVariables = Exact<{
  input: RequestPhoneChangeInput;
}>;

export type RequestPhoneChangeMutation = {
  requestPhoneChange: { request: { expiresAt: string; resendAvailableAt: string } };
};

export type ConfirmPhoneChangeMutationVariables = Exact<{
  input: ConfirmPhoneChangeInput;
}>;

export type ConfirmPhoneChangeMutation = { confirmPhoneChange: { phone: string } };

export type LinkGoogleIdentityMutationVariables = Exact<{
  input: LinkGoogleIdentityInput;
}>;

export type LinkGoogleIdentityMutation = { linkGoogleIdentity: { identity: { id: string } } };

export type LinkAppleIdentityMutationVariables = Exact<{
  input: LinkAppleIdentityInput;
}>;

export type LinkAppleIdentityMutation = { linkAppleIdentity: { identity: { id: string } } };

export type LinkFacebookIdentityMutationVariables = Exact<{
  input: LinkFacebookIdentityInput;
}>;

export type LinkFacebookIdentityMutation = { linkFacebookIdentity: { identity: { id: string } } };

export type UnlinkIdentityMutationVariables = Exact<{
  input: UnlinkIdentityInput;
}>;

export type UnlinkIdentityMutation = { unlinkIdentity: { ok: boolean } };

export type DeleteAccountMutationVariables = Exact<{
  input: DeleteAccountInput;
}>;

export type DeleteAccountMutation = { deleteAccount: { deletion: { deletedAt: string; purgeAt: string } } };

export type MyDataExportQueryVariables = Exact<{ [key: string]: never }>;

export type MyDataExportQuery = {
  myDataExport: {
    dataExport?: {
      id: string;
      status: DataExportStatus;
      requestedAt: string;
      readyAt?: string | null;
      expiresAt?: string | null;
    } | null;
  };
};

export type RequestDataExportMutationVariables = Exact<{ [key: string]: never }>;

export type RequestDataExportMutation = {
  requestDataExport: {
    dataExport: {
      id: string;
      status: DataExportStatus;
      requestedAt: string;
      readyAt?: string | null;
      expiresAt?: string | null;
    };
  };
};

export type DownloadDataExportMutationVariables = Exact<{
  input: DownloadDataExportInput;
}>;

export type DownloadDataExportMutation = { downloadDataExport: { url: string } };

export type QueueClaimFieldsFragment = {
  itemType: QueueItemType;
  itemId: string;
  moderatorId: string;
  moderatorName: string;
  claimedAt: string;
  expiresAt: string;
};

export type ReportQueueItemFieldsFragment = {
  id: string;
  reporterId: string;
  reportedId: string;
  reasons: Array<ReportReason>;
  details?: string | null;
  context: ReportContext;
  conversationId?: string | null;
  status: ReportStatus;
  priority: ModerationPriority;
  lowTrust: boolean;
  resolution?: ReportResolution | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  targetAutoHidden: boolean;
  targetOpenReports: number;
  targetStatus: string;
  targetFirstName?: string | null;
  claim?: {
    itemType: QueueItemType;
    itemId: string;
    moderatorId: string;
    moderatorName: string;
    claimedAt: string;
    expiresAt: string;
  } | null;
};

export type FlagQueueItemFieldsFragment = {
  id: string;
  userId: string;
  userName?: string | null;
  userStatus?: string | null;
  type: UserFlagType;
  priority: ModerationPriority;
  details?: unknown | null;
  resolution?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
};

export type AppealQueueItemFieldsFragment = {
  id: string;
  status: AppealStatus;
  message: string;
  locale: string;
  userId: string;
  userName?: string | null;
  userStatus?: string | null;
  note?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  action: {
    id: string;
    type: ModerationActionType;
    reason: string;
    note: string;
    expiresAt?: string | null;
    actorId?: string | null;
    actorName?: string | null;
    reportId?: string | null;
    banEntries: number;
    createdAt: string;
  };
  reports: Array<{
    id: string;
    reasons: Array<ReportReason>;
    details?: string | null;
    status: ReportStatus;
    resolution?: string | null;
    evidenceCount: number;
    createdAt: string;
  }>;
};

export type BanEntryFieldsFragment = {
  id: string;
  kind: BanEntryKind;
  hashPrefix: string;
  reason: string;
  userId?: string | null;
  actorId?: string | null;
  actorEmail?: string | null;
  createdAt: string;
};

export type AdminResolveReportMutationVariables = Exact<{
  input: AdminResolveReportInput;
}>;

export type AdminResolveReportMutation = {
  adminResolveReport: { report: { id: string; status: ReportStatus; resolution?: ReportResolution | null } };
};

export type AdminReviewPhotoMutationVariables = Exact<{
  input: AdminReviewPhotoInput;
}>;

export type AdminReviewPhotoMutation = {
  adminReviewPhoto: { item: { id: string; status: PhotoReviewStatus; reason?: string | null } };
};

export type AdminClaimQueueItemMutationVariables = Exact<{
  input: AdminClaimQueueItemInput;
}>;

export type AdminClaimQueueItemMutation = {
  adminClaimQueueItem: {
    claim: {
      itemType: QueueItemType;
      itemId: string;
      moderatorId: string;
      moderatorName: string;
      claimedAt: string;
      expiresAt: string;
    };
  };
};

export type AdminReleaseQueueItemMutationVariables = Exact<{
  input: AdminReleaseQueueItemInput;
}>;

export type AdminReleaseQueueItemMutation = { adminReleaseQueueItem: { ok: boolean } };

export type AdminDismissFlagMutationVariables = Exact<{
  input: AdminDismissFlagInput;
}>;

export type AdminDismissFlagMutation = {
  adminDismissFlag: {
    flag: {
      id: string;
      userId: string;
      userName?: string | null;
      userStatus?: string | null;
      type: UserFlagType;
      priority: ModerationPriority;
      details?: unknown | null;
      resolution?: string | null;
      createdAt: string;
      resolvedAt?: string | null;
    };
  };
};

export type AdminReviewVerificationMutationVariables = Exact<{
  input: AdminReviewVerificationInput;
}>;

export type AdminReviewVerificationMutation = {
  adminReviewVerification: { item: { id: string; status: string; reason?: string | null } };
};

export type AdminDecideBanAppealMutationVariables = Exact<{
  input: AdminDecideBanAppealInput;
}>;

export type AdminDecideBanAppealMutation = {
  adminDecideBanAppeal: {
    appeal: {
      id: string;
      status: AppealStatus;
      message: string;
      locale: string;
      userId: string;
      userName?: string | null;
      userStatus?: string | null;
      note?: string | null;
      decidedBy?: string | null;
      decidedAt?: string | null;
      createdAt: string;
      action: {
        id: string;
        type: ModerationActionType;
        reason: string;
        note: string;
        expiresAt?: string | null;
        actorId?: string | null;
        actorName?: string | null;
        reportId?: string | null;
        banEntries: number;
        createdAt: string;
      };
      reports: Array<{
        id: string;
        reasons: Array<ReportReason>;
        details?: string | null;
        status: ReportStatus;
        resolution?: string | null;
        evidenceCount: number;
        createdAt: string;
      }>;
    };
  };
};

export type AdminModerateUserMutationVariables = Exact<{
  input: AdminModerateUserInput;
}>;

export type AdminModerateUserMutation = { adminModerateUser: { action: { id: string } } };

export type SubmitBanAppealMutationVariables = Exact<{
  input: SubmitBanAppealInput;
}>;

export type SubmitBanAppealMutation = { submitBanAppeal: { appeal: { id: string; status: AppealStatus } } };

export type AcknowledgeModerationNoticeMutationVariables = Exact<{
  input: AcknowledgeModerationNoticeInput;
}>;

export type AcknowledgeModerationNoticeMutation = { acknowledgeModerationNotice: { ok: boolean } };

export type AdminAddBanEntryMutationVariables = Exact<{
  input: AdminAddBanEntryInput;
}>;

export type AdminAddBanEntryMutation = {
  adminAddBanEntry: {
    entry: {
      id: string;
      kind: BanEntryKind;
      hashPrefix: string;
      reason: string;
      userId?: string | null;
      actorId?: string | null;
      actorEmail?: string | null;
      createdAt: string;
    };
  };
};

export type AdminRemoveBanEntryMutationVariables = Exact<{
  input: AdminRemoveBanEntryInput;
}>;

export type AdminRemoveBanEntryMutation = { adminRemoveBanEntry: { ok: boolean } };

export type AdminModerationQueueCountsQueryVariables = Exact<{ [key: string]: never }>;

export type AdminModerationQueueCountsQuery = {
  adminModerationQueueCounts: {
    counts: {
      autoHidden: number;
      pendingPhotos: number;
      pendingVerifications: number;
      pendingAppeals: number;
      oldestOpenReportAt?: string | null;
      oldestPendingPhotoAt?: string | null;
      oldestPendingVerificationAt?: string | null;
      myClaims: number;
      openFlags: number;
      reportsByStatus: Array<{ status: ReportStatus; count: number }>;
    };
  };
};

export type AdminReportQueueQueryVariables = Exact<{
  input: AdminReportQueueInput;
}>;

export type AdminReportQueueQuery = {
  adminReportQueue: {
    data: Array<{
      id: string;
      reporterId: string;
      reportedId: string;
      reasons: Array<ReportReason>;
      details?: string | null;
      context: ReportContext;
      conversationId?: string | null;
      status: ReportStatus;
      priority: ModerationPriority;
      lowTrust: boolean;
      resolution?: ReportResolution | null;
      resolvedBy?: string | null;
      resolvedAt?: string | null;
      createdAt: string;
      targetAutoHidden: boolean;
      targetOpenReports: number;
      targetStatus: string;
      targetFirstName?: string | null;
      claim?: {
        itemType: QueueItemType;
        itemId: string;
        moderatorId: string;
        moderatorName: string;
        claimedAt: string;
        expiresAt: string;
      } | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminReportQueryVariables = Exact<{
  input: AdminReportInput;
}>;

export type AdminReportQuery = {
  adminReport: {
    report: {
      id: string;
      reporterId: string;
      reporterFirstName?: string | null;
      reportedId: string;
      reasons: Array<ReportReason>;
      details?: string | null;
      context: ReportContext;
      conversationId?: string | null;
      status: ReportStatus;
      priority: ModerationPriority;
      lowTrust: boolean;
      resolution?: ReportResolution | null;
      resolvedBy?: string | null;
      resolvedAt?: string | null;
      createdAt: string;
      targetAutoHidden: boolean;
      targetOpenReports: number;
      targetStatus: string;
      targetFirstName?: string | null;
      claim?: {
        itemType: QueueItemType;
        itemId: string;
        moderatorId: string;
        moderatorName: string;
        claimedAt: string;
        expiresAt: string;
      } | null;
      evidence: Array<{
        id: string;
        profileSnapshot?: unknown | null;
        chatSnapshot?: unknown | null;
        createdAt: string;
        photos: Array<{ photoId?: string | null; url: string }>;
        chatPhotos: Array<{ photoId?: string | null; url: string }>;
        chatVoices: Array<{ photoId?: string | null; url: string }>;
      }>;
      targetReports: Array<{
        id: string;
        reporterId: string;
        reportedId: string;
        reasons: Array<ReportReason>;
        details?: string | null;
        context: ReportContext;
        conversationId?: string | null;
        status: ReportStatus;
        priority: ModerationPriority;
        lowTrust: boolean;
        resolution?: ReportResolution | null;
        resolvedBy?: string | null;
        resolvedAt?: string | null;
        createdAt: string;
        targetAutoHidden: boolean;
        targetOpenReports: number;
        targetStatus: string;
        targetFirstName?: string | null;
        claim?: {
          itemType: QueueItemType;
          itemId: string;
          moderatorId: string;
          moderatorName: string;
          claimedAt: string;
          expiresAt: string;
        } | null;
      }>;
      targetActions: Array<{
        id: string;
        type: ModerationActionType;
        field?: ClearableField | null;
        reason: string;
        note: string;
        expiresAt?: string | null;
        actorId?: string | null;
        reportId?: string | null;
        createdAt: string;
      }>;
    };
  };
};

export type AdminPhotoQueueQueryVariables = Exact<{
  input: AdminPhotoQueueInput;
}>;

export type AdminPhotoQueueQuery = {
  adminPhotoQueue: {
    data: Array<{
      id: string;
      kind: PhotoReviewKind;
      status: PhotoReviewStatus;
      priority: ModerationPriority;
      photoId?: string | null;
      messageId?: string | null;
      videoId?: string | null;
      userId: string;
      provider: string;
      topConfidence?: number | null;
      reason?: string | null;
      faceCount?: number | null;
      imageUrl: string;
      ownerRejections: number;
      createdAt: string;
      labels: Array<{ name: string; parent: string; confidence: number }>;
      claim?: {
        itemType: QueueItemType;
        itemId: string;
        moderatorId: string;
        moderatorName: string;
        claimedAt: string;
        expiresAt: string;
      } | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminFlagQueueQueryVariables = Exact<{
  input: AdminFlagQueueInput;
}>;

export type AdminFlagQueueQuery = {
  adminFlagQueue: {
    data: Array<{
      id: string;
      userId: string;
      userName?: string | null;
      userStatus?: string | null;
      type: UserFlagType;
      priority: ModerationPriority;
      details?: unknown | null;
      resolution?: string | null;
      createdAt: string;
      resolvedAt?: string | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminVerificationQueueQueryVariables = Exact<{
  input: AdminVerificationQueueInput;
}>;

export type AdminVerificationQueueQuery = {
  adminVerificationQueue: {
    data: Array<{
      id: string;
      userId: string;
      userName?: string | null;
      pose: VerificationPose;
      selfieUrl?: string | null;
      previousRejections: number;
      provider?: string | null;
      similarity?: number | null;
      method?: VerificationMethod | null;
      status: string;
      submittedAt?: string | null;
      photos: Array<{ id: string; url: string }>;
      claim?: {
        itemType: QueueItemType;
        itemId: string;
        moderatorId: string;
        moderatorName: string;
        claimedAt: string;
        expiresAt: string;
      } | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminAppealQueueQueryVariables = Exact<{
  input: AdminAppealQueueInput;
}>;

export type AdminAppealQueueQuery = {
  adminAppealQueue: {
    data: Array<{
      id: string;
      status: AppealStatus;
      message: string;
      locale: string;
      userId: string;
      userName?: string | null;
      userStatus?: string | null;
      note?: string | null;
      decidedBy?: string | null;
      decidedAt?: string | null;
      createdAt: string;
      action: {
        id: string;
        type: ModerationActionType;
        reason: string;
        note: string;
        expiresAt?: string | null;
        actorId?: string | null;
        actorName?: string | null;
        reportId?: string | null;
        banEntries: number;
        createdAt: string;
      };
      reports: Array<{
        id: string;
        reasons: Array<ReportReason>;
        details?: string | null;
        status: ReportStatus;
        resolution?: string | null;
        evidenceCount: number;
        createdAt: string;
      }>;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type MyVerificationQueryVariables = Exact<{ [key: string]: never }>;

export type MyVerificationQuery = {
  myVerification: {
    verification: { status: MemberVerificationStatus; badge: boolean; reason?: string | null };
  };
};

export type MyModerationNoticesQueryVariables = Exact<{ [key: string]: never }>;

export type MyModerationNoticesQuery = {
  myModerationNotices: { notices: Array<{ id: string; type: ModerationActionType; createdAt: string }> };
};

export type AdminBanEntriesQueryVariables = Exact<{
  input: AdminBanEntriesInput;
}>;

export type AdminBanEntriesQuery = {
  adminBanEntries: {
    data: Array<{
      id: string;
      kind: BanEntryKind;
      hashPrefix: string;
      reason: string;
      userId?: string | null;
      actorId?: string | null;
      actorEmail?: string | null;
      createdAt: string;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminMeFieldsFragment = {
  id: string;
  email: string;
  role: string;
  permissions: Array<string>;
  totpEnabled: boolean;
  mustChangePassword: boolean;
};

export type AdminReportFieldsFragment = {
  id: string;
  otherUserId: string;
  otherFirstName?: string | null;
  reasons: Array<string>;
  status: string;
  resolution?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
};

export type AdminAccountFieldsFragment = {
  id: string;
  email: string;
  role: RoleName;
  status: AdminStatus;
  totpEnabled: boolean;
  mustChangePassword: boolean;
  lockedUntil?: string | null;
  lastSignInAt?: string | null;
  createdAt: string;
};

export type AdminAuthPayloadFieldsFragment = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  recoveryCodes?: Array<string> | null;
  admin: {
    id: string;
    email: string;
    role: string;
    permissions: Array<string>;
    totpEnabled: boolean;
    mustChangePassword: boolean;
  };
};

export type AdminChangePasswordMutationVariables = Exact<{
  input: AdminChangePasswordInput;
}>;

export type AdminChangePasswordMutation = { adminChangePassword: { ok: boolean } };

export type AdminCreateAccountMutationVariables = Exact<{
  input: AdminCreateAccountInput;
}>;

export type AdminCreateAccountMutation = {
  adminCreateAccount: {
    temporaryPassword: string;
    inviteEmailQueued: boolean;
    account: {
      id: string;
      email: string;
      role: RoleName;
      status: AdminStatus;
      totpEnabled: boolean;
      mustChangePassword: boolean;
      lockedUntil?: string | null;
      lastSignInAt?: string | null;
      createdAt: string;
    };
  };
};

export type AdminSetAccountRoleMutationVariables = Exact<{
  input: AdminSetAccountRoleInput;
}>;

export type AdminSetAccountRoleMutation = {
  adminSetAccountRole: {
    account: {
      id: string;
      email: string;
      role: RoleName;
      status: AdminStatus;
      totpEnabled: boolean;
      mustChangePassword: boolean;
      lockedUntil?: string | null;
      lastSignInAt?: string | null;
      createdAt: string;
    };
  };
};

export type AdminDisableAccountMutationVariables = Exact<{
  input: AdminDisableAccountInput;
}>;

export type AdminDisableAccountMutation = {
  adminDisableAccount: {
    account: {
      id: string;
      email: string;
      role: RoleName;
      status: AdminStatus;
      totpEnabled: boolean;
      mustChangePassword: boolean;
      lockedUntil?: string | null;
      lastSignInAt?: string | null;
      createdAt: string;
    };
  };
};

export type AdminEnableAccountMutationVariables = Exact<{
  input: AdminEnableAccountInput;
}>;

export type AdminEnableAccountMutation = {
  adminEnableAccount: {
    account: {
      id: string;
      email: string;
      role: RoleName;
      status: AdminStatus;
      totpEnabled: boolean;
      mustChangePassword: boolean;
      lockedUntil?: string | null;
      lastSignInAt?: string | null;
      createdAt: string;
    };
  };
};

export type AdminResetTotpMutationVariables = Exact<{
  input: AdminResetTotpInput;
}>;

export type AdminResetTotpMutation = {
  adminResetTotp: {
    account: {
      id: string;
      email: string;
      role: RoleName;
      status: AdminStatus;
      totpEnabled: boolean;
      mustChangePassword: boolean;
      lockedUntil?: string | null;
      lastSignInAt?: string | null;
      createdAt: string;
    };
  };
};

export type AdminRefreshMutationVariables = Exact<{
  input: AdminRefreshInput;
}>;

export type AdminRefreshMutation = {
  adminRefresh: {
    session: {
      accessToken: string;
      accessTokenExpiresAt: string;
      refreshToken: string;
      refreshTokenExpiresAt: string;
      recoveryCodes?: Array<string> | null;
      admin: {
        id: string;
        email: string;
        role: string;
        permissions: Array<string>;
        totpEnabled: boolean;
        mustChangePassword: boolean;
      };
    };
  };
};

export type AdminSignInMutationVariables = Exact<{
  input: AdminSignInInput;
}>;

export type AdminSignInMutation = { adminSignIn: { challengeId: string; totpSetupRequired: boolean } };

export type AdminSignOutMutationVariables = Exact<{ [key: string]: never }>;

export type AdminSignOutMutation = { adminSignOut: { ok: boolean } };

export type AdminSetupTotpMutationVariables = Exact<{
  input: AdminSetupTotpInput;
}>;

export type AdminSetupTotpMutation = { adminSetupTotp: { otpauthUri: string; secret: string } };

export type AdminVerifyTotpMutationVariables = Exact<{
  input: AdminVerifyTotpInput;
}>;

export type AdminVerifyTotpMutation = {
  adminVerifyTotp: {
    session: {
      accessToken: string;
      accessTokenExpiresAt: string;
      refreshToken: string;
      refreshTokenExpiresAt: string;
      recoveryCodes?: Array<string> | null;
      admin: {
        id: string;
        email: string;
        role: string;
        permissions: Array<string>;
        totpEnabled: boolean;
        mustChangePassword: boolean;
      };
    };
  };
};

export type AdminConfirmTotpMutationVariables = Exact<{
  input: AdminConfirmTotpInput;
}>;

export type AdminConfirmTotpMutation = {
  adminConfirmTotp: {
    session: {
      accessToken: string;
      accessTokenExpiresAt: string;
      refreshToken: string;
      refreshTokenExpiresAt: string;
      recoveryCodes?: Array<string> | null;
      admin: {
        id: string;
        email: string;
        role: string;
        permissions: Array<string>;
        totpEnabled: boolean;
        mustChangePassword: boolean;
      };
    };
  };
};

export type AdminMetricsQueryVariables = Exact<{
  input: AdminMetricsInput;
}>;

export type AdminMetricsQuery = {
  adminMetrics: {
    timeZone: string;
    from: any;
    to: any;
    previousFrom: any;
    previousTo: any;
    metrics: Array<{
      metric: AdminMetric;
      aggregation: MetricAggregation;
      platformApplied: boolean;
      series: Array<{
        dimensionKey: string;
        dimensions: unknown;
        primary: boolean;
        value: number;
        previousValue: number;
        points: Array<{ date: any; value: number }>;
      }>;
    }>;
  };
};

export type AdminMeQueryVariables = Exact<{ [key: string]: never }>;

export type AdminMeQuery = {
  adminMe: {
    admin: {
      id: string;
      email: string;
      role: string;
      permissions: Array<string>;
      totpEnabled: boolean;
      mustChangePassword: boolean;
    };
  };
};

export type AdminUsersQueryVariables = Exact<{
  input: AdminUsersInput;
}>;

export type AdminUsersQuery = {
  adminUsers: {
    data: Array<{
      id: string;
      email?: string | null;
      firstName?: string | null;
      status: MemberStatus;
      deleted: boolean;
      createdAt: string;
      flagged: boolean;
      hasOpenReport: boolean;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminUserQueryVariables = Exact<{
  input: AdminUserInput;
}>;

export type AdminUserQuery = {
  adminUser: {
    user: {
      id: string;
      onBanList: boolean;
      account: {
        status: MemberStatus;
        suspendedUntil?: string | null;
        createdAt: string;
        lastActiveAt?: string | null;
        deletedAt?: string | null;
        purgeAfter?: string | null;
        email?: string | null;
        signInMethods: Array<{ provider: string; email?: string | null; createdAt: string }>;
      };
      profile: {
        firstName?: string | null;
        age?: number | null;
        birthday?: any | null;
        gender?: string | null;
        locale?: string | null;
        bio?: string | null;
        jobTitle?: string | null;
        interests: Array<string>;
      };
      photos: Array<{
        id: string;
        position: number;
        moderationStatus: string;
        rejectionReason?: string | null;
        moderatedAt?: string | null;
        screeningLabels?: unknown | null;
        screeningStatus?: string | null;
        url?: string | null;
        deletedAt?: string | null;
        createdAt: string;
      }>;
      subscription: { tier: SubscriptionTier; expiresAt?: string | null; status?: string | null };
      counts: {
        swipes: number;
        likes: number;
        matches: number;
        messagesSent: number;
        reportsReceived: number;
        reportsMade: number;
        blocksMade: number;
        blocksReceived: number;
      };
      reportsReceived: Array<{
        id: string;
        otherUserId: string;
        otherFirstName?: string | null;
        reasons: Array<string>;
        status: string;
        resolution?: string | null;
        createdAt: string;
        resolvedAt?: string | null;
      }>;
      reportsMade: Array<{
        id: string;
        otherUserId: string;
        otherFirstName?: string | null;
        reasons: Array<string>;
        status: string;
        resolution?: string | null;
        createdAt: string;
        resolvedAt?: string | null;
      }>;
      flags: Array<{
        id: string;
        type: string;
        priority: string;
        resolution?: string | null;
        createdAt: string;
        resolvedAt?: string | null;
      }>;
      sanctions: Array<{
        id: string;
        type: string;
        reason: string;
        note: string;
        expiresAt?: string | null;
        actorId?: string | null;
        reportId?: string | null;
        createdAt: string;
      }>;
      moderationHistory: Array<{
        id: string;
        action: string;
        entityType: string;
        entityId?: string | null;
        actorId?: string | null;
        actorEmail?: string | null;
        before?: unknown | null;
        after?: unknown | null;
        createdAt: string;
      }>;
      sessions: Array<{
        id: string;
        deviceName?: string | null;
        platform: string;
        appVersion?: string | null;
        ip?: string | null;
        lastUsedAt: string;
        createdAt: string;
      }>;
    };
  };
};

export type AdminAuditLogQueryVariables = Exact<{
  input: AdminAuditLogInput;
}>;

export type AdminAuditLogQuery = {
  adminAuditLog: {
    data: Array<{
      id: string;
      actorId?: string | null;
      actorEmail?: string | null;
      action: string;
      entityType: string;
      entityId?: string | null;
      targetUserId?: string | null;
      before?: unknown | null;
      after?: unknown | null;
      requestId?: string | null;
      createdAt: string;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminAccountsQueryVariables = Exact<{ [key: string]: never }>;

export type AdminAccountsQuery = {
  adminAccounts: {
    accounts: Array<{
      id: string;
      email: string;
      role: RoleName;
      status: AdminStatus;
      totpEnabled: boolean;
      mustChangePassword: boolean;
      lockedUntil?: string | null;
      lastSignInAt?: string | null;
      createdAt: string;
    }>;
  };
};

export type RequestEmailOtpMutationVariables = Exact<{
  input: RequestEmailOtpInput;
}>;

export type RequestEmailOtpMutation = {
  requestEmailOtp: { challenge: { challengeId: string; resendAvailableAt: string } };
};

export type AcceptConsentMutationVariables = Exact<{
  input: AcceptConsentInput;
}>;

export type AcceptConsentMutation = { acceptConsent: { ok: boolean } };

export type RequestPhoneOtpMutationVariables = Exact<{
  input: RequestPhoneOtpInput;
}>;

export type RequestPhoneOtpMutation = {
  requestPhoneOtp: { challenge: { challengeId: string; resendAvailableAt: string } };
};

export type PhoneCountriesQueryVariables = Exact<{ [key: string]: never }>;

export type PhoneCountriesQuery = {
  phoneCountries: { countries: Array<{ code: string; dialCode: string }> };
};

export type AuthPayloadFieldsFragment = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  isNewUser: boolean;
  needsConsent: boolean;
  user: { id: string; status: MemberStatus };
};

export type RefreshSessionMutationVariables = Exact<{
  input: RefreshSessionInput;
}>;

export type RefreshSessionMutation = {
  refreshSession: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type SignOutMutationVariables = Exact<{ [key: string]: never }>;

export type SignOutMutation = { signOut: { ok: boolean } };

export type VerifyEmailOtpMutationVariables = Exact<{
  input: VerifyEmailOtpInput;
}>;

export type VerifyEmailOtpMutation = {
  verifyEmailOtp: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type VerifyPhoneOtpMutationVariables = Exact<{
  input: VerifyPhoneOtpInput;
}>;

export type VerifyPhoneOtpMutation = {
  verifyPhoneOtp: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type SignInWithGoogleMutationVariables = Exact<{
  input: SignInWithGoogleInput;
}>;

export type SignInWithGoogleMutation = {
  signInWithGoogle: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type SignInWithAppleMutationVariables = Exact<{
  input: SignInWithAppleInput;
}>;

export type SignInWithAppleMutation = {
  signInWithApple: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type SignInWithFacebookMutationVariables = Exact<{
  input: SignInWithFacebookInput;
}>;

export type SignInWithFacebookMutation = {
  signInWithFacebook: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type RestoreAccountMutationVariables = Exact<{
  input: RestoreAccountInput;
}>;

export type RestoreAccountMutation = {
  restoreAccount: {
    session: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresAt: string;
      isNewUser: boolean;
      needsConsent: boolean;
      user: { id: string; status: MemberStatus };
    };
  };
};

export type RevokeSessionMutationVariables = Exact<{
  input: RevokeSessionInput;
}>;

export type RevokeSessionMutation = { revokeSession: { ok: boolean } };

export type SignOutEverywhereMutationVariables = Exact<{ [key: string]: never }>;

export type SignOutEverywhereMutation = { signOutEverywhere: { ok: boolean } };

export type VideoCallSettingsFieldsFragment = { mine: boolean; theirs: boolean; unlocked: boolean };

export type CallFieldsFragment = {
  id: string;
  conversationId: string;
  callerId: string;
  calleeId: string;
  status: CallStatus;
  endReason?: CallEndReason | null;
  outgoing: boolean;
  createdAt: string;
  answeredAt?: string | null;
  endedAt?: string | null;
  durationS?: number | null;
  other?: { userId: string; firstName?: string | null; photos: Array<{ id: string; url: string }> } | null;
};

export type CallJoinFieldsFragment = {
  provider: string;
  url?: string | null;
  token: string;
  room: string;
  expiresAt: string;
};

export type ChatMessageFieldsFragment = {
  id: string;
  conversationId: string;
  clientMessageId: string;
  kind: MessageKind;
  text?: string | null;
  photoUrl?: string | null;
  voiceUrl?: string | null;
  voiceDurationMs?: number | null;
  voiceWaveform: Array<number>;
  unsentAt?: string | null;
  unsendableUntil?: string | null;
  mine: boolean;
  status?: MessageStatus | null;
  createdAt: string;
  gif?: { id: string; url: string; stillUrl: string; width: number; height: number; title: string } | null;
  call?: { id: string; status: CallStatus; durationS?: number | null } | null;
};

export type ChatGifFieldsFragment = {
  id: string;
  url: string;
  stillUrl: string;
  width: number;
  height: number;
  title: string;
};

export type ChatConversationFieldsFragment = {
  id: string;
  matchId: string;
  otherUserId: string;
  lastMessageAt?: string | null;
  unreadCount: number;
  otherLastReadMessageId?: string | null;
  videoCalls: { mine: boolean; theirs: boolean; unlocked: boolean };
  lastMessage?: {
    id: string;
    conversationId: string;
    clientMessageId: string;
    kind: MessageKind;
    text?: string | null;
    photoUrl?: string | null;
    voiceUrl?: string | null;
    voiceDurationMs?: number | null;
    voiceWaveform: Array<number>;
    unsentAt?: string | null;
    unsendableUntil?: string | null;
    mine: boolean;
    status?: MessageStatus | null;
    createdAt: string;
    gif?: { id: string; url: string; stillUrl: string; width: number; height: number; title: string } | null;
    call?: { id: string; status: CallStatus; durationS?: number | null } | null;
  } | null;
  other?: {
    userId: string;
    firstName?: string | null;
    age?: number | null;
    photos: Array<{ id: string; url: string }>;
  } | null;
};

export type SetVideoCallsMutationVariables = Exact<{
  input: SetVideoCallsInput;
}>;

export type SetVideoCallsMutation = {
  setVideoCalls: { videoCalls: { mine: boolean; theirs: boolean; unlocked: boolean } };
};

export type StartCallMutationVariables = Exact<{
  input: StartCallInput;
}>;

export type StartCallMutation = {
  startCall: {
    call: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      join?: { provider: string; url?: string | null; token: string; room: string; expiresAt: string } | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    };
  };
};

export type AnswerCallMutationVariables = Exact<{
  input: AnswerCallInput;
}>;

export type AnswerCallMutation = {
  answerCall: {
    call: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      join?: { provider: string; url?: string | null; token: string; room: string; expiresAt: string } | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    };
  };
};

export type DeclineCallMutationVariables = Exact<{
  input: DeclineCallInput;
}>;

export type DeclineCallMutation = {
  declineCall: {
    call: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    };
  };
};

export type EndCallMutationVariables = Exact<{
  input: EndCallInput;
}>;

export type EndCallMutation = {
  endCall: {
    call: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    };
  };
};

export type JoinCallMutationVariables = Exact<{
  input: JoinCallInput;
}>;

export type JoinCallMutation = {
  joinCall: {
    call: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      join?: { provider: string; url?: string | null; token: string; room: string; expiresAt: string } | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    };
  };
};

export type KeepCallAliveMutationVariables = Exact<{
  input: KeepCallAliveInput;
}>;

export type KeepCallAliveMutation = { keepCallAlive: { ok: boolean } };

export type CreateChatPhotoUploadMutationVariables = Exact<{
  input: CreateChatPhotoUploadInput;
}>;

export type CreateChatPhotoUploadMutation = {
  createChatPhotoUpload: { uploadId: string; uploadUrl: string };
};

export type CreateChatVoiceUploadMutationVariables = Exact<{
  input: CreateChatVoiceUploadInput;
}>;

export type CreateChatVoiceUploadMutation = {
  createChatVoiceUpload: { uploadId: string; uploadUrl: string };
};

export type UnsendMessageMutationVariables = Exact<{
  input: UnsendMessageInput;
}>;

export type UnsendMessageMutation = {
  unsendMessage: {
    message: {
      id: string;
      conversationId: string;
      clientMessageId: string;
      kind: MessageKind;
      text?: string | null;
      photoUrl?: string | null;
      voiceUrl?: string | null;
      voiceDurationMs?: number | null;
      voiceWaveform: Array<number>;
      unsentAt?: string | null;
      unsendableUntil?: string | null;
      mine: boolean;
      status?: MessageStatus | null;
      createdAt: string;
      gif?: {
        id: string;
        url: string;
        stillUrl: string;
        width: number;
        height: number;
        title: string;
      } | null;
      call?: { id: string; status: CallStatus; durationS?: number | null } | null;
    };
  };
};

export type SendMessageMutationVariables = Exact<{
  input: SendMessageInput;
}>;

export type SendMessageMutation = {
  sendMessage: {
    message: {
      id: string;
      conversationId: string;
      clientMessageId: string;
      kind: MessageKind;
      text?: string | null;
      photoUrl?: string | null;
      voiceUrl?: string | null;
      voiceDurationMs?: number | null;
      voiceWaveform: Array<number>;
      unsentAt?: string | null;
      unsendableUntil?: string | null;
      mine: boolean;
      status?: MessageStatus | null;
      createdAt: string;
      gif?: {
        id: string;
        url: string;
        stillUrl: string;
        width: number;
        height: number;
        title: string;
      } | null;
      call?: { id: string; status: CallStatus; durationS?: number | null } | null;
    };
  };
};

export type MarkConversationReadMutationVariables = Exact<{
  input: MarkConversationReadInput;
}>;

export type MarkConversationReadMutation = {
  markConversationRead: { receipt: { conversationId: string; lastReadMessageId?: string | null } };
};

export type SetTypingMutationVariables = Exact<{
  input: SetTypingInput;
}>;

export type SetTypingMutation = { setTyping: { ok: boolean } };

export type ActiveCallQueryVariables = Exact<{ [key: string]: never }>;

export type ActiveCallQuery = {
  activeCall: {
    call?: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    } | null;
  };
};

export type ConversationsQueryVariables = Exact<{
  input: ConversationsInput;
}>;

export type ConversationsQuery = {
  conversations: {
    data: Array<{
      id: string;
      matchId: string;
      otherUserId: string;
      lastMessageAt?: string | null;
      unreadCount: number;
      otherLastReadMessageId?: string | null;
      videoCalls: { mine: boolean; theirs: boolean; unlocked: boolean };
      lastMessage?: {
        id: string;
        conversationId: string;
        clientMessageId: string;
        kind: MessageKind;
        text?: string | null;
        photoUrl?: string | null;
        voiceUrl?: string | null;
        voiceDurationMs?: number | null;
        voiceWaveform: Array<number>;
        unsentAt?: string | null;
        unsendableUntil?: string | null;
        mine: boolean;
        status?: MessageStatus | null;
        createdAt: string;
        gif?: {
          id: string;
          url: string;
          stillUrl: string;
          width: number;
          height: number;
          title: string;
        } | null;
        call?: { id: string; status: CallStatus; durationS?: number | null } | null;
      } | null;
      other?: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type ConversationQueryVariables = Exact<{
  input: ConversationInput;
}>;

export type ConversationQuery = {
  conversation: {
    conversation: {
      id: string;
      matchId: string;
      otherUserId: string;
      lastMessageAt?: string | null;
      unreadCount: number;
      otherLastReadMessageId?: string | null;
      videoCalls: { mine: boolean; theirs: boolean; unlocked: boolean };
      lastMessage?: {
        id: string;
        conversationId: string;
        clientMessageId: string;
        kind: MessageKind;
        text?: string | null;
        photoUrl?: string | null;
        voiceUrl?: string | null;
        voiceDurationMs?: number | null;
        voiceWaveform: Array<number>;
        unsentAt?: string | null;
        unsendableUntil?: string | null;
        mine: boolean;
        status?: MessageStatus | null;
        createdAt: string;
        gif?: {
          id: string;
          url: string;
          stillUrl: string;
          width: number;
          height: number;
          title: string;
        } | null;
        call?: { id: string; status: CallStatus; durationS?: number | null } | null;
      } | null;
      other?: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    };
  };
};

export type MessagesQueryVariables = Exact<{
  input: MessagesInput;
}>;

export type MessagesQuery = {
  messages: {
    data: Array<{
      id: string;
      conversationId: string;
      clientMessageId: string;
      kind: MessageKind;
      text?: string | null;
      photoUrl?: string | null;
      voiceUrl?: string | null;
      voiceDurationMs?: number | null;
      voiceWaveform: Array<number>;
      unsentAt?: string | null;
      unsendableUntil?: string | null;
      mine: boolean;
      status?: MessageStatus | null;
      createdAt: string;
      gif?: {
        id: string;
        url: string;
        stillUrl: string;
        width: number;
        height: number;
        title: string;
      } | null;
      call?: { id: string; status: CallStatus; durationS?: number | null } | null;
    }>;
    pageInfo: { hasNextPage: boolean; hasPreviousPage: boolean };
  };
};

export type UnreadSummaryQueryVariables = Exact<{ [key: string]: never }>;

export type UnreadSummaryQuery = { unreadSummary: { conversations: number; messages: number } };

export type IcebreakersQueryVariables = Exact<{
  input: IcebreakersInput;
}>;

export type IcebreakersQuery = { icebreakers: { icebreakers: Array<{ key: string; text: string }> } };

export type TrendingGifsQueryVariables = Exact<{
  input: TrendingGifsInput;
}>;

export type TrendingGifsQuery = {
  trendingGifs: {
    data: Array<{ id: string; url: string; stillUrl: string; width: number; height: number; title: string }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type SearchGifsQueryVariables = Exact<{
  input: SearchGifsInput;
}>;

export type SearchGifsQuery = {
  searchGifs: {
    data: Array<{ id: string; url: string; stillUrl: string; width: number; height: number; title: string }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type CallChangedSubscriptionVariables = Exact<{ [key: string]: never }>;

export type CallChangedSubscription = {
  callChanged: {
    type: CallEventType;
    conversationId: string;
    call?: {
      id: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      status: CallStatus;
      endReason?: CallEndReason | null;
      outgoing: boolean;
      createdAt: string;
      answeredAt?: string | null;
      endedAt?: string | null;
      durationS?: number | null;
      other?: {
        userId: string;
        firstName?: string | null;
        photos: Array<{ id: string; url: string }>;
      } | null;
    } | null;
    videoCalls?: { mine: boolean; theirs: boolean; unlocked: boolean } | null;
  };
};

export type MessageAddedSubscriptionVariables = Exact<{
  input: MessageAddedInput;
}>;

export type MessageAddedSubscription = {
  messageAdded: {
    message: {
      id: string;
      conversationId: string;
      clientMessageId: string;
      kind: MessageKind;
      text?: string | null;
      photoUrl?: string | null;
      voiceUrl?: string | null;
      voiceDurationMs?: number | null;
      voiceWaveform: Array<number>;
      unsentAt?: string | null;
      unsendableUntil?: string | null;
      mine: boolean;
      status?: MessageStatus | null;
      createdAt: string;
      gif?: {
        id: string;
        url: string;
        stillUrl: string;
        width: number;
        height: number;
        title: string;
      } | null;
      call?: { id: string; status: CallStatus; durationS?: number | null } | null;
    };
  };
};

export type MessageUnsentSubscriptionVariables = Exact<{
  input: MessageUnsentInput;
}>;

export type MessageUnsentSubscription = {
  messageUnsent: {
    message: {
      id: string;
      conversationId: string;
      clientMessageId: string;
      kind: MessageKind;
      text?: string | null;
      photoUrl?: string | null;
      voiceUrl?: string | null;
      voiceDurationMs?: number | null;
      voiceWaveform: Array<number>;
      unsentAt?: string | null;
      unsendableUntil?: string | null;
      mine: boolean;
      status?: MessageStatus | null;
      createdAt: string;
      gif?: {
        id: string;
        url: string;
        stillUrl: string;
        width: number;
        height: number;
        title: string;
      } | null;
      call?: { id: string; status: CallStatus; durationS?: number | null } | null;
    };
  };
};

export type TypingChangedSubscriptionVariables = Exact<{
  input: TypingChangedInput;
}>;

export type TypingChangedSubscription = {
  typingChanged: { conversationId: string; userId: string; isTyping: boolean };
};

export type ConversationReadSubscriptionVariables = Exact<{
  input: ConversationReadInput;
}>;

export type ConversationReadSubscription = {
  conversationRead: {
    receipt: { conversationId: string; userId: string; lastReadMessageId?: string | null };
  };
};

export type DiscoveryDeckFieldsFragment = {
  exhausted: boolean;
  paused: boolean;
  cards: Array<{
    userId: string;
    firstName?: string | null;
    age?: number | null;
    distanceKm?: number | null;
    gender?: Gender | null;
    bio?: string | null;
    interests: Array<string>;
    jobTitle?: string | null;
    company?: string | null;
    school?: string | null;
    heightCm?: number | null;
    lookingFor?: LookingFor | null;
    smoking?: Smoking | null;
    drinking?: Drinking | null;
    workout?: Workout | null;
    pets?: Pets | null;
    diet?: Diet | null;
    zodiac?: Zodiac | null;
    religion?: Religion | null;
    recentlyActive: boolean;
    verified: boolean;
    superLikedYou: boolean;
    passportPlace?: { id: string; name: string; countryName: string } | null;
    photos: Array<{ id: string; url: string }>;
    prompts: Array<{ key: string; answer: string }>;
    video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
    spotify?: {
      topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
      anthem?: {
        id: string;
        title: string;
        artists: Array<string>;
        imageUrl?: string | null;
        previewUrl?: string | null;
        spotifyUrl: string;
      } | null;
    } | null;
  }>;
  pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  widened?: { distance: boolean; age: boolean } | null;
};

export type ExploreDeckFieldsFragment = {
  exhausted: boolean;
  paused: boolean;
  cards: Array<{
    userId: string;
    firstName?: string | null;
    age?: number | null;
    distanceKm?: number | null;
    gender?: Gender | null;
    bio?: string | null;
    interests: Array<string>;
    jobTitle?: string | null;
    company?: string | null;
    school?: string | null;
    heightCm?: number | null;
    lookingFor?: LookingFor | null;
    smoking?: Smoking | null;
    drinking?: Drinking | null;
    workout?: Workout | null;
    pets?: Pets | null;
    diet?: Diet | null;
    zodiac?: Zodiac | null;
    religion?: Religion | null;
    recentlyActive: boolean;
    verified: boolean;
    superLikedYou: boolean;
    passportPlace?: { id: string; name: string; countryName: string } | null;
    photos: Array<{ id: string; url: string }>;
    prompts: Array<{ key: string; answer: string }>;
    video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
    spotify?: {
      topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
      anthem?: {
        id: string;
        title: string;
        artists: Array<string>;
        imageUrl?: string | null;
        previewUrl?: string | null;
        spotifyUrl: string;
      } | null;
    } | null;
  }>;
  pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  widened?: { distance: boolean; age: boolean } | null;
};

export type DiscoveryDeckQueryVariables = Exact<{
  input: DiscoveryDeckInput;
}>;

export type DiscoveryDeckQuery = {
  discoveryDeck: {
    exhausted: boolean;
    paused: boolean;
    cards: Array<{
      userId: string;
      firstName?: string | null;
      age?: number | null;
      distanceKm?: number | null;
      gender?: Gender | null;
      bio?: string | null;
      interests: Array<string>;
      jobTitle?: string | null;
      company?: string | null;
      school?: string | null;
      heightCm?: number | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      recentlyActive: boolean;
      verified: boolean;
      superLikedYou: boolean;
      passportPlace?: { id: string; name: string; countryName: string } | null;
      photos: Array<{ id: string; url: string }>;
      prompts: Array<{ key: string; answer: string }>;
      video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
      spotify?: {
        topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
        anthem?: {
          id: string;
          title: string;
          artists: Array<string>;
          imageUrl?: string | null;
          previewUrl?: string | null;
          spotifyUrl: string;
        } | null;
      } | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
    widened?: { distance: boolean; age: boolean } | null;
  };
};

export type ExploreDeckQueryVariables = Exact<{
  input: ExploreDeckInput;
}>;

export type ExploreDeckQuery = {
  exploreDeck: {
    exhausted: boolean;
    paused: boolean;
    cards: Array<{
      userId: string;
      firstName?: string | null;
      age?: number | null;
      distanceKm?: number | null;
      gender?: Gender | null;
      bio?: string | null;
      interests: Array<string>;
      jobTitle?: string | null;
      company?: string | null;
      school?: string | null;
      heightCm?: number | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      recentlyActive: boolean;
      verified: boolean;
      superLikedYou: boolean;
      passportPlace?: { id: string; name: string; countryName: string } | null;
      photos: Array<{ id: string; url: string }>;
      prompts: Array<{ key: string; answer: string }>;
      video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
      spotify?: {
        topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
        anthem?: {
          id: string;
          title: string;
          artists: Array<string>;
          imageUrl?: string | null;
          previewUrl?: string | null;
          spotifyUrl: string;
        } | null;
      } | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
    widened?: { distance: boolean; age: boolean } | null;
  };
};

export type BoostStatusFieldsFragment = {
  remaining: number;
  monthlyAllowance: number;
  resetsAt?: string | null;
  active?: { id: string; startsAt: string; endsAt: string } | null;
  summary?: { id: string; views: number; likes: number } | null;
};

export type MyBoostQueryVariables = Exact<{ [key: string]: never }>;

export type MyBoostQuery = {
  myBoost: {
    boost: {
      remaining: number;
      monthlyAllowance: number;
      resetsAt?: string | null;
      active?: { id: string; startsAt: string; endsAt: string } | null;
      summary?: { id: string; views: number; likes: number } | null;
    };
  };
};

export type DismissBoostSummaryMutationVariables = Exact<{
  input: DismissBoostSummaryInput;
}>;

export type DismissBoostSummaryMutation = {
  dismissBoostSummary: {
    boost: {
      remaining: number;
      monthlyAllowance: number;
      resetsAt?: string | null;
      active?: { id: string; startsAt: string; endsAt: string } | null;
      summary?: { id: string; views: number; likes: number } | null;
    };
  };
};

export type TopPicksQueryVariables = Exact<{ [key: string]: never }>;

export type TopPicksQuery = {
  topPicks: {
    total: number;
    unlocked: boolean;
    refreshesAt: string;
    paused: boolean;
    cards: Array<{
      userId: string;
      firstName?: string | null;
      age?: number | null;
      distanceKm?: number | null;
      gender?: Gender | null;
      bio?: string | null;
      interests: Array<string>;
      jobTitle?: string | null;
      company?: string | null;
      school?: string | null;
      heightCm?: number | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      recentlyActive: boolean;
      verified: boolean;
      superLikedYou: boolean;
      passportPlace?: { id: string; name: string; countryName: string } | null;
      photos: Array<{ id: string; url: string }>;
      prompts: Array<{ key: string; answer: string }>;
      video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
      spotify?: {
        topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
        anthem?: {
          id: string;
          title: string;
          artists: Array<string>;
          imageUrl?: string | null;
          previewUrl?: string | null;
          spotifyUrl: string;
        } | null;
      } | null;
    }>;
    locked: Array<{ imageUrl?: string | null }>;
  };
};

export type MatchesMyCardPreviewQueryVariables = Exact<{ [key: string]: never }>;

export type MatchesMyCardPreviewQuery = {
  myCardPreview: {
    card: { userId: string; firstName?: string | null; photos: Array<{ id: string; url: string }> };
  };
};

export type DeckCardFieldsFragment = {
  userId: string;
  firstName?: string | null;
  age?: number | null;
  distanceKm?: number | null;
  gender?: Gender | null;
  bio?: string | null;
  interests: Array<string>;
  jobTitle?: string | null;
  company?: string | null;
  school?: string | null;
  heightCm?: number | null;
  lookingFor?: LookingFor | null;
  smoking?: Smoking | null;
  drinking?: Drinking | null;
  workout?: Workout | null;
  pets?: Pets | null;
  diet?: Diet | null;
  zodiac?: Zodiac | null;
  religion?: Religion | null;
  recentlyActive: boolean;
  verified: boolean;
  superLikedYou: boolean;
  passportPlace?: { id: string; name: string; countryName: string } | null;
  photos: Array<{ id: string; url: string }>;
  prompts: Array<{ key: string; answer: string }>;
  video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
  spotify?: {
    topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
    anthem?: {
      id: string;
      title: string;
      artists: Array<string>;
      imageUrl?: string | null;
      previewUrl?: string | null;
      spotifyUrl: string;
    } | null;
  } | null;
};

export type MyCardPreviewQueryVariables = Exact<{ [key: string]: never }>;

export type MyCardPreviewQuery = {
  myCardPreview: {
    card: {
      userId: string;
      firstName?: string | null;
      age?: number | null;
      distanceKm?: number | null;
      gender?: Gender | null;
      bio?: string | null;
      interests: Array<string>;
      jobTitle?: string | null;
      company?: string | null;
      school?: string | null;
      heightCm?: number | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      recentlyActive: boolean;
      verified: boolean;
      superLikedYou: boolean;
      passportPlace?: { id: string; name: string; countryName: string } | null;
      photos: Array<{ id: string; url: string }>;
      prompts: Array<{ key: string; answer: string }>;
      video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
      spotify?: {
        topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
        anthem?: {
          id: string;
          title: string;
          artists: Array<string>;
          imageUrl?: string | null;
          previewUrl?: string | null;
          spotifyUrl: string;
        } | null;
      } | null;
    };
  };
};

export type SwipeLimitsFieldsFragment = {
  likesRemaining?: number | null;
  likesResetAt?: string | null;
  superLikesRemaining?: number | null;
  superLikesResetAt: string;
  canRewind: boolean;
};

export type SwipeLimitsQueryVariables = Exact<{ [key: string]: never }>;

export type SwipeLimitsQuery = {
  swipeLimits: {
    limits: {
      likesRemaining?: number | null;
      likesResetAt?: string | null;
      superLikesRemaining?: number | null;
      superLikesResetAt: string;
      canRewind: boolean;
    };
  };
};

export type SwipeMutationVariables = Exact<{
  input: SwipeInput;
}>;

export type SwipeMutation = {
  swipe: {
    swipe: { id: string; targetId: string; action: SwipeAction };
    match?: {
      matchId: string;
      conversationId?: string | null;
      createdAt: string;
      isSuperLike: boolean;
    } | null;
    limits: {
      likesRemaining?: number | null;
      likesResetAt?: string | null;
      superLikesRemaining?: number | null;
      superLikesResetAt: string;
      canRewind: boolean;
    };
  };
};

export type RewindMutationVariables = Exact<{ [key: string]: never }>;

export type RewindMutation = {
  rewind: {
    swipe: { id: string; targetId: string; action: SwipeAction };
    limits: {
      likesRemaining?: number | null;
      likesResetAt?: string | null;
      superLikesRemaining?: number | null;
      superLikesResetAt: string;
      canRewind: boolean;
    };
  };
};

export type MatchFieldsFragment = {
  id: string;
  conversationId?: string | null;
  createdAt: string;
  isSuperLike: boolean;
  isNew: boolean;
  unreadCount: number;
  expiresAt?: string | null;
  canExtend: boolean;
  lastMessage?: {
    id: string;
    kind: MessageKind;
    text?: string | null;
    mine: boolean;
    createdAt: string;
  } | null;
  other: {
    userId: string;
    firstName?: string | null;
    age?: number | null;
    distanceKm?: number | null;
    gender?: Gender | null;
    bio?: string | null;
    interests: Array<string>;
    jobTitle?: string | null;
    company?: string | null;
    school?: string | null;
    heightCm?: number | null;
    lookingFor?: LookingFor | null;
    smoking?: Smoking | null;
    drinking?: Drinking | null;
    workout?: Workout | null;
    pets?: Pets | null;
    diet?: Diet | null;
    zodiac?: Zodiac | null;
    religion?: Religion | null;
    recentlyActive: boolean;
    verified: boolean;
    passportPlace?: { id: string; name: string; countryName: string } | null;
    photos: Array<{ id: string; url: string }>;
    prompts: Array<{ key: string; answer: string }>;
    video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
    spotify?: {
      topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
      anthem?: {
        id: string;
        title: string;
        artists: Array<string>;
        imageUrl?: string | null;
        previewUrl?: string | null;
        spotifyUrl: string;
      } | null;
    } | null;
  };
};

export type MatchesQueryVariables = Exact<{
  input: MatchesInput;
}>;

export type MatchesQuery = {
  matches: {
    data: Array<{
      id: string;
      conversationId?: string | null;
      createdAt: string;
      isSuperLike: boolean;
      isNew: boolean;
      unreadCount: number;
      expiresAt?: string | null;
      canExtend: boolean;
      lastMessage?: {
        id: string;
        kind: MessageKind;
        text?: string | null;
        mine: boolean;
        createdAt: string;
      } | null;
      other: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        distanceKm?: number | null;
        gender?: Gender | null;
        bio?: string | null;
        interests: Array<string>;
        jobTitle?: string | null;
        company?: string | null;
        school?: string | null;
        heightCm?: number | null;
        lookingFor?: LookingFor | null;
        smoking?: Smoking | null;
        drinking?: Drinking | null;
        workout?: Workout | null;
        pets?: Pets | null;
        diet?: Diet | null;
        zodiac?: Zodiac | null;
        religion?: Religion | null;
        recentlyActive: boolean;
        verified: boolean;
        passportPlace?: { id: string; name: string; countryName: string } | null;
        photos: Array<{ id: string; url: string }>;
        prompts: Array<{ key: string; answer: string }>;
        video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
        spotify?: {
          topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
          anthem?: {
            id: string;
            title: string;
            artists: Array<string>;
            imageUrl?: string | null;
            previewUrl?: string | null;
            spotifyUrl: string;
          } | null;
        } | null;
      };
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type MatchQueryVariables = Exact<{
  input: MatchInput;
}>;

export type MatchQuery = {
  match: {
    match: {
      id: string;
      conversationId?: string | null;
      createdAt: string;
      isSuperLike: boolean;
      isNew: boolean;
      unreadCount: number;
      expiresAt?: string | null;
      canExtend: boolean;
      lastMessage?: {
        id: string;
        kind: MessageKind;
        text?: string | null;
        mine: boolean;
        createdAt: string;
      } | null;
      other: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        distanceKm?: number | null;
        gender?: Gender | null;
        bio?: string | null;
        interests: Array<string>;
        jobTitle?: string | null;
        company?: string | null;
        school?: string | null;
        heightCm?: number | null;
        lookingFor?: LookingFor | null;
        smoking?: Smoking | null;
        drinking?: Drinking | null;
        workout?: Workout | null;
        pets?: Pets | null;
        diet?: Diet | null;
        zodiac?: Zodiac | null;
        religion?: Religion | null;
        recentlyActive: boolean;
        verified: boolean;
        passportPlace?: { id: string; name: string; countryName: string } | null;
        photos: Array<{ id: string; url: string }>;
        prompts: Array<{ key: string; answer: string }>;
        video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
        spotify?: {
          topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
          anthem?: {
            id: string;
            title: string;
            artists: Array<string>;
            imageUrl?: string | null;
            previewUrl?: string | null;
            spotifyUrl: string;
          } | null;
        } | null;
      };
    };
  };
};

export type LikesYouQueryVariables = Exact<{
  input: LikesYouInput;
}>;

export type LikesYouQuery = {
  likesYou: {
    count: number;
    unlocked: boolean;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
    previews: Array<{ imageUrl?: string | null }>;
    profiles: Array<{
      isSuperLike: boolean;
      likedAt: string;
      profile: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        distanceKm?: number | null;
        gender?: Gender | null;
        bio?: string | null;
        interests: Array<string>;
        jobTitle?: string | null;
        company?: string | null;
        school?: string | null;
        heightCm?: number | null;
        lookingFor?: LookingFor | null;
        smoking?: Smoking | null;
        drinking?: Drinking | null;
        workout?: Workout | null;
        pets?: Pets | null;
        diet?: Diet | null;
        zodiac?: Zodiac | null;
        religion?: Religion | null;
        recentlyActive: boolean;
        verified: boolean;
        passportPlace?: { id: string; name: string; countryName: string } | null;
        photos: Array<{ id: string; url: string }>;
        prompts: Array<{ key: string; answer: string }>;
        video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
        spotify?: {
          topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
          anthem?: {
            id: string;
            title: string;
            artists: Array<string>;
            imageUrl?: string | null;
            previewUrl?: string | null;
            spotifyUrl: string;
          } | null;
        } | null;
      };
    }>;
  };
};

export type UnseenMatchesQueryVariables = Exact<{ [key: string]: never }>;

export type UnseenMatchesQuery = {
  unseenMatches: {
    matches: Array<{
      id: string;
      conversationId?: string | null;
      createdAt: string;
      isSuperLike: boolean;
      isNew: boolean;
      unreadCount: number;
      expiresAt?: string | null;
      canExtend: boolean;
      lastMessage?: {
        id: string;
        kind: MessageKind;
        text?: string | null;
        mine: boolean;
        createdAt: string;
      } | null;
      other: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        distanceKm?: number | null;
        gender?: Gender | null;
        bio?: string | null;
        interests: Array<string>;
        jobTitle?: string | null;
        company?: string | null;
        school?: string | null;
        heightCm?: number | null;
        lookingFor?: LookingFor | null;
        smoking?: Smoking | null;
        drinking?: Drinking | null;
        workout?: Workout | null;
        pets?: Pets | null;
        diet?: Diet | null;
        zodiac?: Zodiac | null;
        religion?: Religion | null;
        recentlyActive: boolean;
        verified: boolean;
        passportPlace?: { id: string; name: string; countryName: string } | null;
        photos: Array<{ id: string; url: string }>;
        prompts: Array<{ key: string; answer: string }>;
        video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
        spotify?: {
          topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
          anthem?: {
            id: string;
            title: string;
            artists: Array<string>;
            imageUrl?: string | null;
            previewUrl?: string | null;
            spotifyUrl: string;
          } | null;
        } | null;
      };
    }>;
  };
};

export type MarkMatchSeenMutationVariables = Exact<{
  input: MarkMatchSeenInput;
}>;

export type MarkMatchSeenMutation = { markMatchSeen: { ok: boolean } };

export type ExtendMatchMutationVariables = Exact<{
  input: ExtendMatchInput;
}>;

export type ExtendMatchMutation = {
  extendMatch: {
    match: {
      id: string;
      conversationId?: string | null;
      createdAt: string;
      isSuperLike: boolean;
      isNew: boolean;
      unreadCount: number;
      expiresAt?: string | null;
      canExtend: boolean;
      lastMessage?: {
        id: string;
        kind: MessageKind;
        text?: string | null;
        mine: boolean;
        createdAt: string;
      } | null;
      other: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        distanceKm?: number | null;
        gender?: Gender | null;
        bio?: string | null;
        interests: Array<string>;
        jobTitle?: string | null;
        company?: string | null;
        school?: string | null;
        heightCm?: number | null;
        lookingFor?: LookingFor | null;
        smoking?: Smoking | null;
        drinking?: Drinking | null;
        workout?: Workout | null;
        pets?: Pets | null;
        diet?: Diet | null;
        zodiac?: Zodiac | null;
        religion?: Religion | null;
        recentlyActive: boolean;
        verified: boolean;
        passportPlace?: { id: string; name: string; countryName: string } | null;
        photos: Array<{ id: string; url: string }>;
        prompts: Array<{ key: string; answer: string }>;
        video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
        spotify?: {
          topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
          anthem?: {
            id: string;
            title: string;
            artists: Array<string>;
            imageUrl?: string | null;
            previewUrl?: string | null;
            spotifyUrl: string;
          } | null;
        } | null;
      };
    };
  };
};

export type UnmatchMutationVariables = Exact<{
  input: UnmatchInput;
}>;

export type UnmatchMutation = { unmatch: { ok: boolean } };

export type MatchCreatedSubscriptionVariables = Exact<{ [key: string]: never }>;

export type MatchCreatedSubscription = {
  matchCreated: {
    match: {
      id: string;
      conversationId?: string | null;
      createdAt: string;
      isSuperLike: boolean;
      isNew: boolean;
      unreadCount: number;
      expiresAt?: string | null;
      canExtend: boolean;
      lastMessage?: {
        id: string;
        kind: MessageKind;
        text?: string | null;
        mine: boolean;
        createdAt: string;
      } | null;
      other: {
        userId: string;
        firstName?: string | null;
        age?: number | null;
        distanceKm?: number | null;
        gender?: Gender | null;
        bio?: string | null;
        interests: Array<string>;
        jobTitle?: string | null;
        company?: string | null;
        school?: string | null;
        heightCm?: number | null;
        lookingFor?: LookingFor | null;
        smoking?: Smoking | null;
        drinking?: Drinking | null;
        workout?: Workout | null;
        pets?: Pets | null;
        diet?: Diet | null;
        zodiac?: Zodiac | null;
        religion?: Religion | null;
        recentlyActive: boolean;
        verified: boolean;
        passportPlace?: { id: string; name: string; countryName: string } | null;
        photos: Array<{ id: string; url: string }>;
        prompts: Array<{ key: string; answer: string }>;
        video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
        spotify?: {
          topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
          anthem?: {
            id: string;
            title: string;
            artists: Array<string>;
            imageUrl?: string | null;
            previewUrl?: string | null;
            spotifyUrl: string;
          } | null;
        } | null;
      };
    };
  };
};

export type MatchRemovedSubscriptionVariables = Exact<{ [key: string]: never }>;

export type MatchRemovedSubscription = { matchRemoved: { matchId: string } };

export type MyPhotoFieldsFragment = {
  id: string;
  url: string;
  position: number;
  width: number;
  height: number;
  moderationStatus: PhotoModerationStatus;
  rejectionReason?: string | null;
};

export type MyPhotosQueryVariables = Exact<{ [key: string]: never }>;

export type MyPhotosQuery = {
  myPhotos: {
    photos: Array<{
      id: string;
      url: string;
      position: number;
      width: number;
      height: number;
      moderationStatus: PhotoModerationStatus;
      rejectionReason?: string | null;
    }>;
  };
};

export type CreatePhotoUploadMutationVariables = Exact<{
  input: CreatePhotoUploadInput;
}>;

export type CreatePhotoUploadMutation = {
  createPhotoUpload: { upload: { uploadId: string; uploadUrl: string; expiresAt: string } };
};

export type ConfirmPhotoUploadMutationVariables = Exact<{
  input: ConfirmPhotoUploadInput;
}>;

export type ConfirmPhotoUploadMutation = {
  confirmPhotoUpload: {
    photo: {
      id: string;
      url: string;
      position: number;
      width: number;
      height: number;
      moderationStatus: PhotoModerationStatus;
      rejectionReason?: string | null;
    };
  };
};

export type DeletePhotoMutationVariables = Exact<{
  input: DeletePhotoInput;
}>;

export type DeletePhotoMutation = { deletePhoto: { ok: boolean } };

export type ReorderPhotosMutationVariables = Exact<{
  input: ReorderPhotosInput;
}>;

export type ReorderPhotosMutation = {
  reorderPhotos: {
    photos: Array<{
      id: string;
      url: string;
      position: number;
      width: number;
      height: number;
      moderationStatus: PhotoModerationStatus;
      rejectionReason?: string | null;
    }>;
  };
};

export type MyVideoFieldsFragment = {
  id: string;
  url: string;
  durationMs: number;
  width: number;
  height: number;
  contentType: string;
  sizeBytes: number;
  moderationStatus: PhotoModerationStatus;
  rejectionReason?: string | null;
  createdAt: string;
};

export type MyVideoQueryVariables = Exact<{ [key: string]: never }>;

export type MyVideoQuery = {
  myVideo: {
    video?: {
      id: string;
      url: string;
      durationMs: number;
      width: number;
      height: number;
      contentType: string;
      sizeBytes: number;
      moderationStatus: PhotoModerationStatus;
      rejectionReason?: string | null;
      createdAt: string;
    } | null;
  };
};

export type CreateVideoUploadMutationVariables = Exact<{
  input: CreateVideoUploadInput;
}>;

export type CreateVideoUploadMutation = {
  createVideoUpload: { upload: { uploadId: string; uploadUrl: string; expiresAt: string } };
};

export type ConfirmVideoUploadMutationVariables = Exact<{
  input: ConfirmVideoUploadInput;
}>;

export type ConfirmVideoUploadMutation = {
  confirmVideoUpload: {
    video: {
      id: string;
      url: string;
      durationMs: number;
      width: number;
      height: number;
      contentType: string;
      sizeBytes: number;
      moderationStatus: PhotoModerationStatus;
      rejectionReason?: string | null;
      createdAt: string;
    };
  };
};

export type DeleteVideoMutationVariables = Exact<{ [key: string]: never }>;

export type DeleteVideoMutation = { deleteVideo: { ok: boolean } };

export type DiscoverMyProfileQueryVariables = Exact<{ [key: string]: never }>;

export type DiscoverMyProfileQuery = { myProfile: { profile: { interests: Array<string> } } };

export type MatchProfileFieldsFragment = {
  userId: string;
  firstName?: string | null;
  age?: number | null;
  distanceKm?: number | null;
  gender?: Gender | null;
  bio?: string | null;
  interests: Array<string>;
  jobTitle?: string | null;
  company?: string | null;
  school?: string | null;
  heightCm?: number | null;
  lookingFor?: LookingFor | null;
  smoking?: Smoking | null;
  drinking?: Drinking | null;
  workout?: Workout | null;
  pets?: Pets | null;
  diet?: Diet | null;
  zodiac?: Zodiac | null;
  religion?: Religion | null;
  recentlyActive: boolean;
  verified: boolean;
  passportPlace?: { id: string; name: string; countryName: string } | null;
  photos: Array<{ id: string; url: string }>;
  prompts: Array<{ key: string; answer: string }>;
  video?: { id: string; url: string; durationMs: number; width: number; height: number } | null;
  spotify?: {
    topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
    anthem?: {
      id: string;
      title: string;
      artists: Array<string>;
      imageUrl?: string | null;
      previewUrl?: string | null;
      spotifyUrl: string;
    } | null;
  } | null;
};

export type SpotifyArtistFieldsFragment = {
  id: string;
  name: string;
  imageUrl?: string | null;
  spotifyUrl: string;
};

export type SpotifyTrackFieldsFragment = {
  id: string;
  title: string;
  artists: Array<string>;
  imageUrl?: string | null;
  previewUrl?: string | null;
  spotifyUrl: string;
};

export type MyProfileFieldsFragment = {
  bio?: string | null;
  company?: string | null;
  heightCm?: number | null;
  interests: Array<string>;
  jobTitle?: string | null;
  lookingFor?: LookingFor | null;
  smoking?: Smoking | null;
  drinking?: Drinking | null;
  workout?: Workout | null;
  pets?: Pets | null;
  diet?: Diet | null;
  zodiac?: Zodiac | null;
  religion?: Religion | null;
  paused: boolean;
  pausedAt?: string | null;
  school?: string | null;
  showGender: boolean;
  showRecentlyActive: boolean;
  hideAge: boolean;
  hideDistance: boolean;
  canHideAgeDistance: boolean;
  incognito: boolean;
  canGoIncognito: boolean;
  prompts: Array<{ key: string; answer: string }>;
};

export type ProfileMeQueryVariables = Exact<{ [key: string]: never }>;

export type ProfileMeQuery = {
  me: {
    me: {
      id: string;
      firstName?: string | null;
      birthday?: any | null;
      gender?: Gender | null;
      status: MemberStatus;
    };
  };
  myProfile: {
    profile: {
      bio?: string | null;
      company?: string | null;
      heightCm?: number | null;
      interests: Array<string>;
      jobTitle?: string | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      paused: boolean;
      pausedAt?: string | null;
      school?: string | null;
      showGender: boolean;
      showRecentlyActive: boolean;
      hideAge: boolean;
      hideDistance: boolean;
      canHideAgeDistance: boolean;
      incognito: boolean;
      canGoIncognito: boolean;
      prompts: Array<{ key: string; answer: string }>;
    };
  };
};

export type UpdateProfileMutationVariables = Exact<{
  input: UpdateProfileInput;
}>;

export type UpdateProfileMutation = {
  updateProfile: {
    profile: {
      bio?: string | null;
      company?: string | null;
      heightCm?: number | null;
      interests: Array<string>;
      jobTitle?: string | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      paused: boolean;
      pausedAt?: string | null;
      school?: string | null;
      showGender: boolean;
      showRecentlyActive: boolean;
      hideAge: boolean;
      hideDistance: boolean;
      canHideAgeDistance: boolean;
      incognito: boolean;
      canGoIncognito: boolean;
      prompts: Array<{ key: string; answer: string }>;
    };
  };
};

export type PauseProfileMutationVariables = Exact<{ [key: string]: never }>;

export type PauseProfileMutation = {
  pauseProfile: {
    profile: {
      bio?: string | null;
      company?: string | null;
      heightCm?: number | null;
      interests: Array<string>;
      jobTitle?: string | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      paused: boolean;
      pausedAt?: string | null;
      school?: string | null;
      showGender: boolean;
      showRecentlyActive: boolean;
      hideAge: boolean;
      hideDistance: boolean;
      canHideAgeDistance: boolean;
      incognito: boolean;
      canGoIncognito: boolean;
      prompts: Array<{ key: string; answer: string }>;
    };
  };
};

export type ResumeProfileMutationVariables = Exact<{ [key: string]: never }>;

export type ResumeProfileMutation = {
  resumeProfile: {
    profile: {
      bio?: string | null;
      company?: string | null;
      heightCm?: number | null;
      interests: Array<string>;
      jobTitle?: string | null;
      lookingFor?: LookingFor | null;
      smoking?: Smoking | null;
      drinking?: Drinking | null;
      workout?: Workout | null;
      pets?: Pets | null;
      diet?: Diet | null;
      zodiac?: Zodiac | null;
      religion?: Religion | null;
      paused: boolean;
      pausedAt?: string | null;
      school?: string | null;
      showGender: boolean;
      showRecentlyActive: boolean;
      hideAge: boolean;
      hideDistance: boolean;
      canHideAgeDistance: boolean;
      incognito: boolean;
      canGoIncognito: boolean;
      prompts: Array<{ key: string; answer: string }>;
    };
  };
};

export type DiscoverySettingsFieldsFragment = {
  ageMax: number;
  ageMin: number;
  maxDistanceKm: number;
  showGenders: Array<Gender>;
  widenWhenEmpty: boolean;
};

export type MyDiscoverySettingsQueryVariables = Exact<{ [key: string]: never }>;

export type MyDiscoverySettingsQuery = {
  myDiscoverySettings: {
    settings: {
      ageMax: number;
      ageMin: number;
      maxDistanceKm: number;
      showGenders: Array<Gender>;
      widenWhenEmpty: boolean;
    };
  };
};

export type UpdateDiscoverySettingsMutationVariables = Exact<{
  input: UpdateDiscoverySettingsInput;
}>;

export type UpdateDiscoverySettingsMutation = {
  updateDiscoverySettings: {
    settings: {
      ageMax: number;
      ageMin: number;
      maxDistanceKm: number;
      showGenders: Array<Gender>;
      widenWhenEmpty: boolean;
    };
  };
};

export type MySpotifyFieldsFragment = {
  displayName?: string | null;
  connectedAt: string;
  topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
  anthem?: {
    id: string;
    title: string;
    artists: Array<string>;
    imageUrl?: string | null;
    previewUrl?: string | null;
    spotifyUrl: string;
  } | null;
};

export type MyConnectedAccountsQueryVariables = Exact<{ [key: string]: never }>;

export type MyConnectedAccountsQuery = {
  myConnectedAccounts: {
    spotify?: {
      displayName?: string | null;
      connectedAt: string;
      topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
      anthem?: {
        id: string;
        title: string;
        artists: Array<string>;
        imageUrl?: string | null;
        previewUrl?: string | null;
        spotifyUrl: string;
      } | null;
    } | null;
  };
};

export type ConnectSpotifyMutationVariables = Exact<{
  input: ConnectSpotifyInput;
}>;

export type ConnectSpotifyMutation = { connectSpotify: { url: string } };

export type DisconnectSpotifyMutationVariables = Exact<{ [key: string]: never }>;

export type DisconnectSpotifyMutation = { disconnectSpotify: { ok: boolean } };

export type SpotifyTopTracksQueryVariables = Exact<{ [key: string]: never }>;

export type SpotifyTopTracksQuery = {
  spotifyTopTracks: {
    tracks: Array<{
      id: string;
      title: string;
      artists: Array<string>;
      imageUrl?: string | null;
      previewUrl?: string | null;
      spotifyUrl: string;
    }>;
  };
};

export type SearchSpotifyTracksQueryVariables = Exact<{
  input: SearchSpotifyTracksInput;
}>;

export type SearchSpotifyTracksQuery = {
  searchSpotifyTracks: {
    tracks: Array<{
      id: string;
      title: string;
      artists: Array<string>;
      imageUrl?: string | null;
      previewUrl?: string | null;
      spotifyUrl: string;
    }>;
  };
};

export type SetSpotifyAnthemMutationVariables = Exact<{
  input: SetSpotifyAnthemInput;
}>;

export type SetSpotifyAnthemMutation = {
  setSpotifyAnthem: {
    spotify: {
      displayName?: string | null;
      connectedAt: string;
      topArtists: Array<{ id: string; name: string; imageUrl?: string | null; spotifyUrl: string }>;
      anthem?: {
        id: string;
        title: string;
        artists: Array<string>;
        imageUrl?: string | null;
        previewUrl?: string | null;
        spotifyUrl: string;
      } | null;
    };
  };
};

export type BlockUserMutationVariables = Exact<{
  input: BlockUserInput;
}>;

export type BlockUserMutation = { blockUser: { ok: boolean } };

export type ReportUserMutationVariables = Exact<{
  input: ReportUserInput;
}>;

export type ReportUserMutation = { reportUser: { ok: boolean } };

export type ReportableContactsQueryVariables = Exact<{ [key: string]: never }>;

export type ReportableContactsQuery = {
  reportableContacts: {
    contacts: Array<{
      userId: string;
      matchId: string;
      firstName?: string | null;
      matchedAt: string;
      endedAt: string;
      photo?: { id: string; url: string } | null;
    }>;
  };
};

export type AdminCampaignFieldsFragment = {
  id: string;
  name: string;
  segment: CampaignSegment;
  status: CampaignStatus;
  subjectEn: string;
  subjectVi: string;
  previewEn: string;
  previewVi: string;
  bodyEn: string;
  bodyVi: string;
  ctaLabelEn?: string | null;
  ctaLabelVi?: string | null;
  ctaUrl?: string | null;
  scheduledAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  stats: {
    recipients: number;
    queued: number;
    sent: number;
    skipped: number;
    failed: number;
    opened: number;
  };
};

export type AdminCampaignsQueryVariables = Exact<{
  input: AdminCampaignsInput;
}>;

export type AdminCampaignsQuery = {
  adminCampaigns: {
    data: Array<{
      id: string;
      name: string;
      segment: CampaignSegment;
      status: CampaignStatus;
      subjectEn: string;
      subjectVi: string;
      previewEn: string;
      previewVi: string;
      bodyEn: string;
      bodyVi: string;
      ctaLabelEn?: string | null;
      ctaLabelVi?: string | null;
      ctaUrl?: string | null;
      scheduledAt?: string | null;
      startedAt?: string | null;
      finishedAt?: string | null;
      createdAt: string;
      updatedAt: string;
      stats: {
        recipients: number;
        queued: number;
        sent: number;
        skipped: number;
        failed: number;
        opened: number;
      };
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminCampaignQueryVariables = Exact<{
  input: AdminCampaignInput;
}>;

export type AdminCampaignQuery = {
  adminCampaign: {
    campaign: {
      id: string;
      name: string;
      segment: CampaignSegment;
      status: CampaignStatus;
      subjectEn: string;
      subjectVi: string;
      previewEn: string;
      previewVi: string;
      bodyEn: string;
      bodyVi: string;
      ctaLabelEn?: string | null;
      ctaLabelVi?: string | null;
      ctaUrl?: string | null;
      scheduledAt?: string | null;
      startedAt?: string | null;
      finishedAt?: string | null;
      createdAt: string;
      updatedAt: string;
      stats: {
        recipients: number;
        queued: number;
        sent: number;
        skipped: number;
        failed: number;
        opened: number;
      };
    };
  };
};

export type AdminCampaignAudienceQueryVariables = Exact<{
  input: AdminCampaignAudienceInput;
}>;

export type AdminCampaignAudienceQuery = { adminCampaignAudience: { count: number } };

export type AdminCampaignPreviewQueryVariables = Exact<{
  input: AdminCampaignPreviewInput;
}>;

export type AdminCampaignPreviewQuery = { adminCampaignPreview: { subject: string; html: string } };

export type AdminCreateCampaignMutationVariables = Exact<{
  input: AdminCreateCampaignInput;
}>;

export type AdminCreateCampaignMutation = {
  adminCreateCampaign: {
    campaign: {
      id: string;
      name: string;
      segment: CampaignSegment;
      status: CampaignStatus;
      subjectEn: string;
      subjectVi: string;
      previewEn: string;
      previewVi: string;
      bodyEn: string;
      bodyVi: string;
      ctaLabelEn?: string | null;
      ctaLabelVi?: string | null;
      ctaUrl?: string | null;
      scheduledAt?: string | null;
      startedAt?: string | null;
      finishedAt?: string | null;
      createdAt: string;
      updatedAt: string;
      stats: {
        recipients: number;
        queued: number;
        sent: number;
        skipped: number;
        failed: number;
        opened: number;
      };
    };
  };
};

export type AdminUpdateCampaignMutationVariables = Exact<{
  input: AdminUpdateCampaignInput;
}>;

export type AdminUpdateCampaignMutation = {
  adminUpdateCampaign: {
    campaign: {
      id: string;
      name: string;
      segment: CampaignSegment;
      status: CampaignStatus;
      subjectEn: string;
      subjectVi: string;
      previewEn: string;
      previewVi: string;
      bodyEn: string;
      bodyVi: string;
      ctaLabelEn?: string | null;
      ctaLabelVi?: string | null;
      ctaUrl?: string | null;
      scheduledAt?: string | null;
      startedAt?: string | null;
      finishedAt?: string | null;
      createdAt: string;
      updatedAt: string;
      stats: {
        recipients: number;
        queued: number;
        sent: number;
        skipped: number;
        failed: number;
        opened: number;
      };
    };
  };
};

export type AdminTestSendCampaignMutationVariables = Exact<{
  input: AdminTestSendCampaignInput;
}>;

export type AdminTestSendCampaignMutation = { adminTestSendCampaign: { ok: boolean } };

export type AdminScheduleCampaignMutationVariables = Exact<{
  input: AdminScheduleCampaignInput;
}>;

export type AdminScheduleCampaignMutation = {
  adminScheduleCampaign: {
    campaign: {
      id: string;
      name: string;
      segment: CampaignSegment;
      status: CampaignStatus;
      subjectEn: string;
      subjectVi: string;
      previewEn: string;
      previewVi: string;
      bodyEn: string;
      bodyVi: string;
      ctaLabelEn?: string | null;
      ctaLabelVi?: string | null;
      ctaUrl?: string | null;
      scheduledAt?: string | null;
      startedAt?: string | null;
      finishedAt?: string | null;
      createdAt: string;
      updatedAt: string;
      stats: {
        recipients: number;
        queued: number;
        sent: number;
        skipped: number;
        failed: number;
        opened: number;
      };
    };
  };
};

export type AdminCancelCampaignMutationVariables = Exact<{
  input: AdminCancelCampaignInput;
}>;

export type AdminCancelCampaignMutation = {
  adminCancelCampaign: {
    campaign: {
      id: string;
      name: string;
      segment: CampaignSegment;
      status: CampaignStatus;
      subjectEn: string;
      subjectVi: string;
      previewEn: string;
      previewVi: string;
      bodyEn: string;
      bodyVi: string;
      ctaLabelEn?: string | null;
      ctaLabelVi?: string | null;
      ctaUrl?: string | null;
      scheduledAt?: string | null;
      startedAt?: string | null;
      finishedAt?: string | null;
      createdAt: string;
      updatedAt: string;
      stats: {
        recipients: number;
        queued: number;
        sent: number;
        skipped: number;
        failed: number;
        opened: number;
      };
    };
  };
};

export type MarketingEmailConsentQueryVariables = Exact<{ [key: string]: never }>;

export type MarketingEmailConsentQuery = {
  marketingEmailConsent: { consent: { optIn: boolean; changedAt?: string | null } };
};

export type SetMarketingEmailOptInMutationVariables = Exact<{
  input: SetMarketingEmailOptInInput;
}>;

export type SetMarketingEmailOptInMutation = {
  setMarketingEmailOptIn: { consent: { optIn: boolean; changedAt?: string | null } };
};

export type UnsubscribeMarketingEmailMutationVariables = Exact<{
  input: UnsubscribeMarketingEmailInput;
}>;

export type UnsubscribeMarketingEmailMutation = { unsubscribeMarketingEmail: { ok: boolean } };

export type NotificationPreferencesQueryVariables = Exact<{ [key: string]: never }>;

export type NotificationPreferencesQuery = {
  notificationPreferences: {
    preferences: { newMatch: boolean; newMessage: boolean; superLike: boolean; accountUpdates: boolean };
  };
};

export type UpdateNotificationPreferencesMutationVariables = Exact<{
  input: UpdateNotificationPreferencesInput;
}>;

export type UpdateNotificationPreferencesMutation = {
  updateNotificationPreferences: {
    preferences: { newMatch: boolean; newMessage: boolean; superLike: boolean; accountUpdates: boolean };
  };
};

export type AdminPromoCodeFieldsFragment = {
  id: string;
  code: string;
  plan: SubscriptionTier;
  durationDays: number;
  maxRedemptions?: number | null;
  redeemedCount: number;
  expiresAt?: string | null;
  active: boolean;
  note?: string | null;
  createdAt: string;
};

export type AdminPromoCodesQueryVariables = Exact<{ [key: string]: never }>;

export type AdminPromoCodesQuery = {
  adminPromoCodes: {
    promoCodes: Array<{
      id: string;
      code: string;
      plan: SubscriptionTier;
      durationDays: number;
      maxRedemptions?: number | null;
      redeemedCount: number;
      expiresAt?: string | null;
      active: boolean;
      note?: string | null;
      createdAt: string;
    }>;
  };
};

export type AdminCreatePromoCodeMutationVariables = Exact<{
  input: AdminCreatePromoCodeInput;
}>;

export type AdminCreatePromoCodeMutation = {
  adminCreatePromoCode: {
    promoCode: {
      id: string;
      code: string;
      plan: SubscriptionTier;
      durationDays: number;
      maxRedemptions?: number | null;
      redeemedCount: number;
      expiresAt?: string | null;
      active: boolean;
      note?: string | null;
      createdAt: string;
    };
  };
};

export type AdminSetPromoCodeActiveMutationVariables = Exact<{
  input: AdminSetPromoCodeActiveInput;
}>;

export type AdminSetPromoCodeActiveMutation = {
  adminSetPromoCodeActive: {
    promoCode: {
      id: string;
      code: string;
      plan: SubscriptionTier;
      durationDays: number;
      maxRedemptions?: number | null;
      redeemedCount: number;
      expiresAt?: string | null;
      active: boolean;
      note?: string | null;
      createdAt: string;
    };
  };
};

export type MySubscriptionQueryVariables = Exact<{ [key: string]: never }>;

export type MySubscriptionQuery = {
  mySubscription: {
    subscription: {
      plan: SubscriptionTier;
      status?: EntitlementStatus | null;
      expiresAt?: string | null;
      willRenew: boolean;
      store?: SubscriptionStore | null;
      managementUrl?: string | null;
      isTrial: boolean;
      source?: EntitlementSource | null;
    };
  };
};

export type RedeemPromoCodeMutationVariables = Exact<{
  input: RedeemPromoCodeInput;
}>;

export type RedeemPromoCodeMutation = {
  redeemPromoCode: {
    subscription: { plan: SubscriptionTier; status?: EntitlementStatus | null; expiresAt?: string | null };
  };
};

export type MyInviteQueryVariables = Exact<{ [key: string]: never }>;

export type MyInviteQuery = {
  myInvite: {
    invite: {
      code: string;
      link: string;
      rewardDays: number;
      maxRewards: number;
      rewardedCount: number;
      pendingCount: number;
      canApplyCode: boolean;
      invited: boolean;
    };
  };
};

export type ApplyInviteCodeMutationVariables = Exact<{
  input: ApplyInviteCodeInput;
}>;

export type ApplyInviteCodeMutation = {
  applyInviteCode: {
    invite: {
      code: string;
      link: string;
      rewardDays: number;
      maxRewards: number;
      rewardedCount: number;
      pendingCount: number;
      canApplyCode: boolean;
      invited: boolean;
    };
  };
};

export type MyBalancesQueryVariables = Exact<{ [key: string]: never }>;

export type MyBalancesQuery = { myBalances: { balances: { superLikes: number; boosts: number } } };

export type SupportRequestFieldsFragment = {
  id: string;
  category: SupportCategory;
  status: SupportRequestStatus;
  message: string;
  email?: string | null;
  accountEmail?: string | null;
  memberFirstName?: string | null;
  userId?: string | null;
  appVersion?: string | null;
  platform?: string | null;
  locale?: string | null;
  adminNote?: string | null;
  createdAt: string;
  closedAt?: string | null;
};

export type AdminSupportRequestsQueryVariables = Exact<{
  input: AdminSupportRequestsInput;
}>;

export type AdminSupportRequestsQuery = {
  adminSupportRequests: {
    totalCount: number;
    data: Array<{
      id: string;
      category: SupportCategory;
      status: SupportRequestStatus;
      message: string;
      email?: string | null;
      accountEmail?: string | null;
      memberFirstName?: string | null;
      userId?: string | null;
      appVersion?: string | null;
      platform?: string | null;
      locale?: string | null;
      adminNote?: string | null;
      createdAt: string;
      closedAt?: string | null;
    }>;
    pageInfo: { hasNextPage: boolean; endCursor?: string | null };
  };
};

export type AdminCloseSupportRequestMutationVariables = Exact<{
  input: AdminCloseSupportRequestInput;
}>;

export type AdminCloseSupportRequestMutation = {
  adminCloseSupportRequest: {
    request: {
      id: string;
      category: SupportCategory;
      status: SupportRequestStatus;
      message: string;
      email?: string | null;
      accountEmail?: string | null;
      memberFirstName?: string | null;
      userId?: string | null;
      appVersion?: string | null;
      platform?: string | null;
      locale?: string | null;
      adminNote?: string | null;
      createdAt: string;
      closedAt?: string | null;
    };
  };
};

export type SubmitSupportRequestMutationVariables = Exact<{
  input: SubmitSupportRequestInput;
}>;

export type SubmitSupportRequestMutation = { submitSupportRequest: { request: { id: string } } };

export type CreateSupportScreenshotUploadMutationVariables = Exact<{
  input: CreateSupportScreenshotUploadInput;
}>;

export type CreateSupportScreenshotUploadMutation = {
  createSupportScreenshotUpload: { upload: { uploadUrl: string; file: { id: string } } };
};

export type ConfirmSupportScreenshotUploadMutationVariables = Exact<{
  input: ConfirmSupportScreenshotUploadInput;
}>;

export type ConfirmSupportScreenshotUploadMutation = {
  confirmSupportScreenshotUpload: { file: { id: string; status: FileStatus } };
};

export const AppConfigFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AppConfigFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AppConfig' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'minVersionIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'minVersionAndroid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'latestVersionIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'latestVersionAndroid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'storeUrlIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'storeUrlAndroid' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'maintenance' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messageEn' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messageVi' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AppConfigFieldsFragment, unknown>;
export const AdminLegalDocumentFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminLegalDocumentFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'LegalDocument' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'version' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminLegalDocumentFieldsFragment, unknown>;
export const PlaceFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlaceFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Place' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryCode' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlaceFieldsFragment, unknown>;
export const PassportStatusFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PassportStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PassportStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'setAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'recent' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'canUsePassport' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlaceFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Place' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryCode' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PassportStatusFieldsFragment, unknown>;
export const OnboardingMeFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'OnboardingMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthdayConfirmedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interestedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lat' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lng' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'nextStep' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<OnboardingMeFieldsFragment, unknown>;
export const ProfileMeFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProfileMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ProfileMeFieldsFragment, unknown>;
export const QueueClaimFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<QueueClaimFieldsFragment, unknown>;
export const ReportQueueItemFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ReportQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ReportQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reporterId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reportedId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
          { kind: 'Field', name: { kind: 'Name', value: 'details' } },
          { kind: 'Field', name: { kind: 'Name', value: 'context' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lowTrust' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetAutoHidden' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetOpenReports' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetFirstName' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'claim' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } }],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ReportQueueItemFieldsFragment, unknown>;
export const FlagQueueItemFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'FlagQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'FlagQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
          { kind: 'Field', name: { kind: 'Name', value: 'details' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<FlagQueueItemFieldsFragment, unknown>;
export const AppealQueueItemFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AppealQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AppealQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'decidedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'decidedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'action' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                { kind: 'Field', name: { kind: 'Name', value: 'note' } },
                { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'actorName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reportId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'banEntries' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reports' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
                { kind: 'Field', name: { kind: 'Name', value: 'details' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
                { kind: 'Field', name: { kind: 'Name', value: 'evidenceCount' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AppealQueueItemFieldsFragment, unknown>;
export const BanEntryFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BanEntryFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'BanEntry' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hashPrefix' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'actorEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BanEntryFieldsFragment, unknown>;
export const AdminMeFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminMe' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'permissions' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminMeFieldsFragment, unknown>;
export const AdminReportFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminReportFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReportInfo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherFirstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminReportFieldsFragment, unknown>;
export const AdminAccountFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAccountFieldsFragment, unknown>;
export const AdminAuthPayloadFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recoveryCodes' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'admin' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
                { kind: 'Field', name: { kind: 'Name', value: 'permissions' } },
                { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAuthPayloadFieldsFragment, unknown>;
export const AuthPayloadFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AuthPayloadFieldsFragment, unknown>;
export const VideoCallSettingsFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'VideoCallSettingsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'VideoCallSettings' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'theirs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<VideoCallSettingsFieldsFragment, unknown>;
export const CallFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CallFieldsFragment, unknown>;
export const CallJoinFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallJoinFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'CallJoin' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
          { kind: 'Field', name: { kind: 'Name', value: 'room' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CallJoinFieldsFragment, unknown>;
export const ChatGifFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ChatGifFieldsFragment, unknown>;
export const ChatMessageFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ChatMessageFieldsFragment, unknown>;
export const ChatConversationFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatConversationFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatConversation' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'matchId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastMessageAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherLastReadMessageId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'videoCalls' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'theirs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ChatConversationFieldsFragment, unknown>;
export const SpotifyArtistFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SpotifyArtistFieldsFragment, unknown>;
export const SpotifyTrackFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SpotifyTrackFieldsFragment, unknown>;
export const DeckCardFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeckCardFieldsFragment, unknown>;
export const DiscoveryDeckFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DiscoveryDeckFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DiscoveryDeckOutput' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'cards' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DeckCardFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'pageInfo' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'exhausted' } },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'widened' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'distance' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DiscoveryDeckFieldsFragment, unknown>;
export const ExploreDeckFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ExploreDeckFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ExploreDeckOutput' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'cards' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DeckCardFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'pageInfo' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'exhausted' } },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'widened' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'distance' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ExploreDeckFieldsFragment, unknown>;
export const BoostStatusFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BoostStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'BoostStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'remaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'monthlyAllowance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resetsAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'startsAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'summary' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'views' } },
                { kind: 'Field', name: { kind: 'Name', value: 'likes' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BoostStatusFieldsFragment, unknown>;
export const SwipeLimitsFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SwipeLimitsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SwipeLimits' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'likesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'likesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canRewind' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SwipeLimitsFieldsFragment, unknown>;
export const MatchProfileFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchProfileFieldsFragment, unknown>;
export const MatchFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Match' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isNew' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canExtend' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } }],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchFieldsFragment, unknown>;
export const MyPhotoFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyPhotoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Photo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'position' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyPhotoFieldsFragment, unknown>;
export const MyVideoFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyVideoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ProfileVideo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'contentType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sizeBytes' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyVideoFieldsFragment, unknown>;
export const MyProfileFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MyProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pausedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showRecentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideAge' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canHideAgeDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'incognito' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canGoIncognito' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyProfileFieldsFragment, unknown>;
export const DiscoverySettingsFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DiscoverySettingsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DiscoverySettings' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'ageMax' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ageMin' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxDistanceKm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGenders' } },
          { kind: 'Field', name: { kind: 'Name', value: 'widenWhenEmpty' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DiscoverySettingsFieldsFragment, unknown>;
export const MySpotifyFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MySpotifyFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MySpotify' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'connectedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'topArtists' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'anthem' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } }],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MySpotifyFieldsFragment, unknown>;
export const AdminCampaignFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCampaignFieldsFragment, unknown>;
export const AdminPromoCodeFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminPromoCodeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PromoCode' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'code' } },
          { kind: 'Field', name: { kind: 'Name', value: 'plan' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationDays' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxRedemptions' } },
          { kind: 'Field', name: { kind: 'Name', value: 'redeemedCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'active' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminPromoCodeFieldsFragment, unknown>;
export const SupportRequestFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SupportRequestFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SupportRequest' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accountEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'memberFirstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'appVersion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'platform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'adminNote' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'closedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SupportRequestFieldsFragment, unknown>;
export const AdminAppConfigDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminAppConfig' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminAppConfig' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'appConfig' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AppConfigFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AppConfigFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AppConfig' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'minVersionIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'minVersionAndroid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'latestVersionIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'latestVersionAndroid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'storeUrlIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'storeUrlAndroid' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'maintenance' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messageEn' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messageVi' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAppConfigQuery, AdminAppConfigQueryVariables>;
export const AdminUpdateAppConfigDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminUpdateAppConfig' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminUpdateAppConfigInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminUpdateAppConfig' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'appConfig' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AppConfigFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AppConfigFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AppConfig' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'minVersionIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'minVersionAndroid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'latestVersionIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'latestVersionAndroid' } },
          { kind: 'Field', name: { kind: 'Name', value: 'storeUrlIos' } },
          { kind: 'Field', name: { kind: 'Name', value: 'storeUrlAndroid' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'maintenance' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messageEn' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messageVi' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminUpdateAppConfigMutation, AdminUpdateAppConfigMutationVariables>;
export const AdminLegalDocumentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminLegalDocument' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'LegalDocumentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'legalDocument' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'document' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminLegalDocumentFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminLegalDocumentFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'LegalDocument' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'version' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminLegalDocumentQuery, AdminLegalDocumentQueryVariables>;
export const AdminPublishLegalDocumentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminPublishLegalDocument' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminPublishLegalDocumentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminPublishLegalDocument' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'document' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminLegalDocumentFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminLegalDocumentFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'LegalDocument' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'version' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminPublishLegalDocumentMutation, AdminPublishLegalDocumentMutationVariables>;
export const LegalDocumentVersionsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LegalDocumentVersions' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'legalDocumentVersions' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'versions' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'version' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LegalDocumentVersionsQuery, LegalDocumentVersionsQueryVariables>;
export const GqlHealthDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'GqlHealth' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [{ kind: 'Field', name: { kind: 'Name', value: 'gqlHealth' } }],
      },
    },
  ],
} as unknown as DocumentNode<GqlHealthQuery, GqlHealthQueryVariables>;
export const LegalDocumentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LegalDocument' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'LegalDocumentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'legalDocument' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'document' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'version' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LegalDocumentQuery, LegalDocumentQueryVariables>;
export const AppStatusDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AppStatus' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'platform' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DevicePlatform' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'version' } },
          type: { kind: 'NonNullType', type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'appStatus' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'platform' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'platform' } },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'version' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'version' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'maintenance' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'messageEn' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'messageVi' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AppStatusQuery, AppStatusQueryVariables>;
export const MyPassportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyPassport' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myPassport' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'passport' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PassportStatusFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlaceFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Place' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryCode' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PassportStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PassportStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'setAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'recent' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'canUsePassport' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyPassportQuery, MyPassportQueryVariables>;
export const SearchPlacesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SearchPlaces' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SearchPlacesInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'searchPlaces' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'places' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlaceFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Place' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryCode' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SearchPlacesQuery, SearchPlacesQueryVariables>;
export const SetPassportLocationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetPassportLocation' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetPassportLocationInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setPassportLocation' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'passport' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PassportStatusFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlaceFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Place' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryCode' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PassportStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PassportStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'setAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'recent' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'canUsePassport' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SetPassportLocationMutation, SetPassportLocationMutationVariables>;
export const ClearPassportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ClearPassport' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'clearPassport' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'passport' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PassportStatusFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlaceFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Place' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryCode' } },
          { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PassportStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PassportStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'setAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'recent' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlaceFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'canUsePassport' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ClearPassportMutation, ClearPassportMutationVariables>;
export const OnboardingMeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'OnboardingMe' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'me' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'OnboardingMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'OnboardingMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthdayConfirmedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interestedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lat' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lng' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'nextStep' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<OnboardingMeQuery, OnboardingMeQueryVariables>;
export const UpdateOnboardingDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateOnboarding' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateOnboardingInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateOnboarding' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'OnboardingMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'OnboardingMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthdayConfirmedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interestedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lat' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lng' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'nextStep' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateOnboardingMutation, UpdateOnboardingMutationVariables>;
export const ConfirmBirthdayDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmBirthday' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConfirmBirthdayInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmBirthday' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'OnboardingMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'OnboardingMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthdayConfirmedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interestedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lat' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lng' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'nextStep' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConfirmBirthdayMutation, ConfirmBirthdayMutationVariables>;
export const UpdateLocationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateLocation' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateLocationInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateLocation' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'OnboardingMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'OnboardingMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthdayConfirmedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interestedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lat' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lng' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'nextStep' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateLocationMutation, UpdateLocationMutationVariables>;
export const CompleteOnboardingDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CompleteOnboarding' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'completeOnboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'OnboardingMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'OnboardingMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthdayConfirmedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interestedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lat' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lng' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onboarding' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'completed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'nextStep' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CompleteOnboardingMutation, CompleteOnboardingMutationVariables>;
export const ProfileUpdateOnboardingDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ProfileUpdateOnboarding' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateOnboardingInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateOnboarding' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ProfileMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProfileMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ProfileUpdateOnboardingMutation, ProfileUpdateOnboardingMutationVariables>;
export const SettingsMeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SettingsMe' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'me' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'phone' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
                    ],
                  },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myIdentities' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'identities' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'phone' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                    ],
                  },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'mySessions' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'sessions' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'deviceName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'platform' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastUsedAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'isCurrent' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SettingsMeQuery, SettingsMeQueryVariables>;
export const UpdateLocaleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateLocale' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateLocaleInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateLocale' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateLocaleMutation, UpdateLocaleMutationVariables>;
export const RequestEmailChangeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RequestEmailChange' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RequestEmailChangeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'requestEmailChange' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'request' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resendAvailableAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RequestEmailChangeMutation, RequestEmailChangeMutationVariables>;
export const ConfirmEmailChangeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmEmailChange' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConfirmEmailChangeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmEmailChange' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'email' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConfirmEmailChangeMutation, ConfirmEmailChangeMutationVariables>;
export const RequestPhoneChangeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RequestPhoneChange' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RequestPhoneChangeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'requestPhoneChange' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'request' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resendAvailableAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RequestPhoneChangeMutation, RequestPhoneChangeMutationVariables>;
export const ConfirmPhoneChangeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmPhoneChange' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConfirmPhoneChangeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmPhoneChange' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'phone' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConfirmPhoneChangeMutation, ConfirmPhoneChangeMutationVariables>;
export const LinkGoogleIdentityDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'LinkGoogleIdentity' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'LinkGoogleIdentityInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'linkGoogleIdentity' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'identity' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'id' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LinkGoogleIdentityMutation, LinkGoogleIdentityMutationVariables>;
export const LinkAppleIdentityDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'LinkAppleIdentity' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'LinkAppleIdentityInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'linkAppleIdentity' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'identity' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'id' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LinkAppleIdentityMutation, LinkAppleIdentityMutationVariables>;
export const LinkFacebookIdentityDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'LinkFacebookIdentity' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'LinkFacebookIdentityInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'linkFacebookIdentity' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'identity' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'id' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LinkFacebookIdentityMutation, LinkFacebookIdentityMutationVariables>;
export const UnlinkIdentityDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UnlinkIdentity' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UnlinkIdentityInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unlinkIdentity' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UnlinkIdentityMutation, UnlinkIdentityMutationVariables>;
export const DeleteAccountDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeleteAccount' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DeleteAccountInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteAccount' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'deletion' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'deletedAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'purgeAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeleteAccountMutation, DeleteAccountMutationVariables>;
export const MyDataExportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyDataExport' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myDataExport' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'dataExport' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'requestedAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'readyAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyDataExportQuery, MyDataExportQueryVariables>;
export const RequestDataExportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RequestDataExport' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'requestDataExport' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'dataExport' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'requestedAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'readyAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RequestDataExportMutation, RequestDataExportMutationVariables>;
export const DownloadDataExportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DownloadDataExport' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DownloadDataExportInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'downloadDataExport' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'url' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DownloadDataExportMutation, DownloadDataExportMutationVariables>;
export const AdminResolveReportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminResolveReport' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminResolveReportInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminResolveReport' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'report' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminResolveReportMutation, AdminResolveReportMutationVariables>;
export const AdminReviewPhotoDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminReviewPhoto' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReviewPhotoInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminReviewPhoto' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'item' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminReviewPhotoMutation, AdminReviewPhotoMutationVariables>;
export const AdminClaimQueueItemDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminClaimQueueItem' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminClaimQueueItemInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminClaimQueueItem' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'claim' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminClaimQueueItemMutation, AdminClaimQueueItemMutationVariables>;
export const AdminReleaseQueueItemDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminReleaseQueueItem' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReleaseQueueItemInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminReleaseQueueItem' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminReleaseQueueItemMutation, AdminReleaseQueueItemMutationVariables>;
export const AdminDismissFlagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminDismissFlag' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminDismissFlagInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminDismissFlag' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'flag' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'FlagQueueItemFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'FlagQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'FlagQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
          { kind: 'Field', name: { kind: 'Name', value: 'details' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminDismissFlagMutation, AdminDismissFlagMutationVariables>;
export const AdminReviewVerificationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminReviewVerification' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReviewVerificationInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminReviewVerification' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'item' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminReviewVerificationMutation, AdminReviewVerificationMutationVariables>;
export const AdminDecideBanAppealDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminDecideBanAppeal' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminDecideBanAppealInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminDecideBanAppeal' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'appeal' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AppealQueueItemFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AppealQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AppealQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'decidedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'decidedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'action' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                { kind: 'Field', name: { kind: 'Name', value: 'note' } },
                { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'actorName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reportId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'banEntries' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reports' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
                { kind: 'Field', name: { kind: 'Name', value: 'details' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
                { kind: 'Field', name: { kind: 'Name', value: 'evidenceCount' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminDecideBanAppealMutation, AdminDecideBanAppealMutationVariables>;
export const AdminModerateUserDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminModerateUser' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminModerateUserInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminModerateUser' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'action' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'id' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminModerateUserMutation, AdminModerateUserMutationVariables>;
export const SubmitBanAppealDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SubmitBanAppeal' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SubmitBanAppealInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'submitBanAppeal' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'appeal' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SubmitBanAppealMutation, SubmitBanAppealMutationVariables>;
export const AcknowledgeModerationNoticeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AcknowledgeModerationNotice' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AcknowledgeModerationNoticeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'acknowledgeModerationNotice' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AcknowledgeModerationNoticeMutation,
  AcknowledgeModerationNoticeMutationVariables
>;
export const AdminAddBanEntryDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminAddBanEntry' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAddBanEntryInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminAddBanEntry' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'entry' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'BanEntryFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BanEntryFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'BanEntry' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hashPrefix' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'actorEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAddBanEntryMutation, AdminAddBanEntryMutationVariables>;
export const AdminRemoveBanEntryDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminRemoveBanEntry' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminRemoveBanEntryInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminRemoveBanEntry' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminRemoveBanEntryMutation, AdminRemoveBanEntryMutationVariables>;
export const AdminModerationQueueCountsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminModerationQueueCounts' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminModerationQueueCounts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'counts' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'reportsByStatus' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'count' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'autoHidden' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'pendingPhotos' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'pendingVerifications' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'pendingAppeals' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'oldestOpenReportAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'oldestPendingPhotoAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'oldestPendingVerificationAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'myClaims' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'openFlags' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminModerationQueueCountsQuery, AdminModerationQueueCountsQueryVariables>;
export const AdminReportQueueDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminReportQueue' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReportQueueInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminReportQueue' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ReportQueueItemFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ReportQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ReportQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reporterId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reportedId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
          { kind: 'Field', name: { kind: 'Name', value: 'details' } },
          { kind: 'Field', name: { kind: 'Name', value: 'context' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lowTrust' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetAutoHidden' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetOpenReports' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetFirstName' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'claim' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminReportQueueQuery, AdminReportQueueQueryVariables>;
export const AdminReportDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminReport' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReportInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminReport' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'report' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reporterId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reporterFirstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reportedId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'details' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'context' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lowTrust' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resolvedBy' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetAutoHidden' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetOpenReports' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetStatus' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetFirstName' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'claim' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'evidence' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'profileSnapshot' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'chatSnapshot' } },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'photos' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'photoId' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'chatPhotos' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'photoId' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                                ],
                              },
                            },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'chatVoices' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'photoId' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                                ],
                              },
                            },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'targetReports' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            {
                              kind: 'FragmentSpread',
                              name: { kind: 'Name', value: 'ReportQueueItemFields' },
                            },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'targetActions' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'field' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'note' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'reportId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ReportQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ReportQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reporterId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reportedId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
          { kind: 'Field', name: { kind: 'Name', value: 'details' } },
          { kind: 'Field', name: { kind: 'Name', value: 'context' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lowTrust' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetAutoHidden' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetOpenReports' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'targetFirstName' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'claim' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminReportQuery, AdminReportQueryVariables>;
export const AdminPhotoQueueDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminPhotoQueue' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminPhotoQueueInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminPhotoQueue' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'photoId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'messageId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'videoId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'labels' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'parent' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'confidence' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'topConfidence' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'faceCount' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'ownerRejections' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'claim' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminPhotoQueueQuery, AdminPhotoQueueQueryVariables>;
export const AdminFlagQueueDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminFlagQueue' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminFlagQueueInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminFlagQueue' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'FlagQueueItemFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'FlagQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'FlagQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
          { kind: 'Field', name: { kind: 'Name', value: 'details' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminFlagQueueQuery, AdminFlagQueueQueryVariables>;
export const AdminVerificationQueueDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminVerificationQueue' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminVerificationQueueInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminVerificationQueue' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'pose' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'selfieUrl' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'photos' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'previousRejections' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'similarity' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'method' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'submittedAt' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'claim' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'QueueClaimFields' } },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'QueueClaimFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'QueueClaim' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'itemType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'itemId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderatorName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'claimedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminVerificationQueueQuery, AdminVerificationQueueQueryVariables>;
export const AdminAppealQueueDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminAppealQueue' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAppealQueueInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminAppealQueue' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AppealQueueItemFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AppealQueueItemFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AppealQueueItem' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'decidedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'decidedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'action' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                { kind: 'Field', name: { kind: 'Name', value: 'note' } },
                { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'actorName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reportId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'banEntries' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reports' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
                { kind: 'Field', name: { kind: 'Name', value: 'details' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
                { kind: 'Field', name: { kind: 'Name', value: 'evidenceCount' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAppealQueueQuery, AdminAppealQueueQueryVariables>;
export const MyVerificationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyVerification' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myVerification' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'verification' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'badge' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyVerificationQuery, MyVerificationQueryVariables>;
export const MyModerationNoticesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyModerationNotices' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myModerationNotices' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'notices' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyModerationNoticesQuery, MyModerationNoticesQueryVariables>;
export const AdminBanEntriesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminBanEntries' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminBanEntriesInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminBanEntries' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'BanEntryFields' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BanEntryFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'BanEntry' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hashPrefix' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'actorEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminBanEntriesQuery, AdminBanEntriesQueryVariables>;
export const AdminChangePasswordDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminChangePassword' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminChangePasswordInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminChangePassword' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminChangePasswordMutation, AdminChangePasswordMutationVariables>;
export const AdminCreateAccountDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminCreateAccount' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCreateAccountInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCreateAccount' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'account' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAccountFields' } },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'temporaryPassword' } },
                { kind: 'Field', name: { kind: 'Name', value: 'inviteEmailQueued' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCreateAccountMutation, AdminCreateAccountMutationVariables>;
export const AdminSetAccountRoleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminSetAccountRole' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminSetAccountRoleInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminSetAccountRole' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'account' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAccountFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminSetAccountRoleMutation, AdminSetAccountRoleMutationVariables>;
export const AdminDisableAccountDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminDisableAccount' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminDisableAccountInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminDisableAccount' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'account' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAccountFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminDisableAccountMutation, AdminDisableAccountMutationVariables>;
export const AdminEnableAccountDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminEnableAccount' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminEnableAccountInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminEnableAccount' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'account' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAccountFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminEnableAccountMutation, AdminEnableAccountMutationVariables>;
export const AdminResetTotpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminResetTotp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminResetTotpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminResetTotp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'account' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAccountFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminResetTotpMutation, AdminResetTotpMutationVariables>;
export const AdminRefreshDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminRefresh' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminRefreshInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminRefresh' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recoveryCodes' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'admin' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
                { kind: 'Field', name: { kind: 'Name', value: 'permissions' } },
                { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminRefreshMutation, AdminRefreshMutationVariables>;
export const AdminSignInDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminSignIn' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminSignInInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminSignIn' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'challengeId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'totpSetupRequired' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminSignInMutation, AdminSignInMutationVariables>;
export const AdminSignOutDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminSignOut' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminSignOut' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminSignOutMutation, AdminSignOutMutationVariables>;
export const AdminSetupTotpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminSetupTotp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminSetupTotpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminSetupTotp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'otpauthUri' } },
                { kind: 'Field', name: { kind: 'Name', value: 'secret' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminSetupTotpMutation, AdminSetupTotpMutationVariables>;
export const AdminVerifyTotpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminVerifyTotp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminVerifyTotpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminVerifyTotp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recoveryCodes' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'admin' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
                { kind: 'Field', name: { kind: 'Name', value: 'permissions' } },
                { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminVerifyTotpMutation, AdminVerifyTotpMutationVariables>;
export const AdminConfirmTotpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminConfirmTotp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminConfirmTotpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminConfirmTotp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshTokenExpiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recoveryCodes' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'admin' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                { kind: 'Field', name: { kind: 'Name', value: 'role' } },
                { kind: 'Field', name: { kind: 'Name', value: 'permissions' } },
                { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminConfirmTotpMutation, AdminConfirmTotpMutationVariables>;
export const AdminMetricsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminMetrics' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminMetricsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminMetrics' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'timeZone' } },
                { kind: 'Field', name: { kind: 'Name', value: 'from' } },
                { kind: 'Field', name: { kind: 'Name', value: 'to' } },
                { kind: 'Field', name: { kind: 'Name', value: 'previousFrom' } },
                { kind: 'Field', name: { kind: 'Name', value: 'previousTo' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'metrics' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'metric' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'aggregation' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'platformApplied' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'series' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'dimensionKey' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'dimensions' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'primary' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'value' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'previousValue' } },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'points' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'date' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'value' } },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminMetricsQuery, AdminMetricsQueryVariables>;
export const AdminMeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminMe' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminMe' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'admin' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminMeFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminMe' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'permissions' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminMeQuery, AdminMeQueryVariables>;
export const AdminUsersDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminUsers' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminUsersInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminUsers' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'deleted' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'flagged' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'hasOpenReport' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminUsersQuery, AdminUsersQueryVariables>;
export const AdminUserDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminUser' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminUserInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminUser' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'user' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'account' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'suspendedUntil' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'lastActiveAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'deletedAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'purgeAfter' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                            {
                              kind: 'Field',
                              name: { kind: 'Name', value: 'signInMethods' },
                              selectionSet: {
                                kind: 'SelectionSet',
                                selections: [
                                  { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'email' } },
                                  { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                                ],
                              },
                            },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'profile' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'age' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'photos' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'position' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'moderatedAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'screeningLabels' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'screeningStatus' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'deletedAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'subscription' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'tier' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'counts' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'swipes' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'likes' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'matches' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'messagesSent' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'reportsReceived' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'reportsMade' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'blocksMade' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'blocksReceived' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'reportsReceived' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminReportFields' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'reportsMade' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminReportFields' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'flags' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'priority' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'sanctions' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'note' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'reportId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                          ],
                        },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'onBanList' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'moderationHistory' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'action' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'entityType' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'entityId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'actorEmail' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'before' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'after' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                          ],
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'sessions' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'deviceName' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'platform' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'appVersion' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'ip' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'lastUsedAt' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminReportFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminReportInfo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherFirstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'reasons' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolution' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resolvedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminUserQuery, AdminUserQueryVariables>;
export const AdminAuditLogDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminAuditLog' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAuditLogInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminAuditLog' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'actorId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'actorEmail' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'action' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'entityType' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'entityId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetUserId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'before' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'after' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'requestId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAuditLogQuery, AdminAuditLogQueryVariables>;
export const AdminAccountsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminAccounts' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminAccounts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'accounts' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminAccountFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminAccountFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminAccount' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'totpEnabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'mustChangePassword' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lockedUntil' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastSignInAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminAccountsQuery, AdminAccountsQueryVariables>;
export const RequestEmailOtpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RequestEmailOtp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RequestEmailOtpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'requestEmailOtp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'challenge' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'challengeId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resendAvailableAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RequestEmailOtpMutation, RequestEmailOtpMutationVariables>;
export const AcceptConsentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AcceptConsent' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AcceptConsentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'acceptConsent' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AcceptConsentMutation, AcceptConsentMutationVariables>;
export const RequestPhoneOtpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RequestPhoneOtp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RequestPhoneOtpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'requestPhoneOtp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'challenge' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'challengeId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'resendAvailableAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RequestPhoneOtpMutation, RequestPhoneOtpMutationVariables>;
export const PhoneCountriesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'PhoneCountries' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'phoneCountries' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'countries' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'code' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'dialCode' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PhoneCountriesQuery, PhoneCountriesQueryVariables>;
export const RefreshSessionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RefreshSession' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RefreshSessionInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'refreshSession' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RefreshSessionMutation, RefreshSessionMutationVariables>;
export const SignOutDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SignOut' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'signOut' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SignOutMutation, SignOutMutationVariables>;
export const VerifyEmailOtpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'VerifyEmailOtp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'VerifyEmailOtpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'verifyEmailOtp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<VerifyEmailOtpMutation, VerifyEmailOtpMutationVariables>;
export const VerifyPhoneOtpDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'VerifyPhoneOtp' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'VerifyPhoneOtpInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'verifyPhoneOtp' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<VerifyPhoneOtpMutation, VerifyPhoneOtpMutationVariables>;
export const SignInWithGoogleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SignInWithGoogle' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SignInWithGoogleInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'signInWithGoogle' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SignInWithGoogleMutation, SignInWithGoogleMutationVariables>;
export const SignInWithAppleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SignInWithApple' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SignInWithAppleInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'signInWithApple' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SignInWithAppleMutation, SignInWithAppleMutationVariables>;
export const SignInWithFacebookDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SignInWithFacebook' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SignInWithFacebookInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'signInWithFacebook' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SignInWithFacebookMutation, SignInWithFacebookMutationVariables>;
export const RestoreAccountDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RestoreAccount' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RestoreAccountInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'restoreAccount' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'session' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AuthPayloadFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AuthPayloadFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AuthPayload' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accessToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'refreshToken' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accessTokenExpiresAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'user' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'isNewUser' } },
          { kind: 'Field', name: { kind: 'Name', value: 'needsConsent' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RestoreAccountMutation, RestoreAccountMutationVariables>;
export const RevokeSessionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RevokeSession' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RevokeSessionInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'revokeSession' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RevokeSessionMutation, RevokeSessionMutationVariables>;
export const SignOutEverywhereDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SignOutEverywhere' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'signOutEverywhere' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SignOutEverywhereMutation, SignOutEverywhereMutationVariables>;
export const SetVideoCallsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetVideoCalls' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetVideoCallsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setVideoCalls' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'videoCalls' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'VideoCallSettingsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'VideoCallSettingsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'VideoCallSettings' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'theirs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SetVideoCallsMutation, SetVideoCallsMutationVariables>;
export const StartCallDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'StartCall' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'StartCallInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'startCall' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'join' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallJoinFields' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallJoinFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'CallJoin' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
          { kind: 'Field', name: { kind: 'Name', value: 'room' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<StartCallMutation, StartCallMutationVariables>;
export const AnswerCallDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AnswerCall' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AnswerCallInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'answerCall' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'join' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallJoinFields' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallJoinFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'CallJoin' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
          { kind: 'Field', name: { kind: 'Name', value: 'room' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AnswerCallMutation, AnswerCallMutationVariables>;
export const DeclineCallDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeclineCall' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DeclineCallInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'declineCall' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeclineCallMutation, DeclineCallMutationVariables>;
export const EndCallDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'EndCall' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'EndCallInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'endCall' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<EndCallMutation, EndCallMutationVariables>;
export const JoinCallDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'JoinCall' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'JoinCallInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'joinCall' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'join' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallJoinFields' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallJoinFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'CallJoin' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
          { kind: 'Field', name: { kind: 'Name', value: 'room' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<JoinCallMutation, JoinCallMutationVariables>;
export const KeepCallAliveDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'KeepCallAlive' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'KeepCallAliveInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'keepCallAlive' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<KeepCallAliveMutation, KeepCallAliveMutationVariables>;
export const CreateChatPhotoUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateChatPhotoUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateChatPhotoUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createChatPhotoUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uploadId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'uploadUrl' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateChatPhotoUploadMutation, CreateChatPhotoUploadMutationVariables>;
export const CreateChatVoiceUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateChatVoiceUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateChatVoiceUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createChatVoiceUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'uploadId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'uploadUrl' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateChatVoiceUploadMutation, CreateChatVoiceUploadMutationVariables>;
export const UnsendMessageDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UnsendMessage' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UnsendMessageInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unsendMessage' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'message' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UnsendMessageMutation, UnsendMessageMutationVariables>;
export const SendMessageDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SendMessage' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SendMessageInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'sendMessage' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'message' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SendMessageMutation, SendMessageMutationVariables>;
export const MarkConversationReadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'MarkConversationRead' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MarkConversationReadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'markConversationRead' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'receipt' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastReadMessageId' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MarkConversationReadMutation, MarkConversationReadMutationVariables>;
export const SetTypingDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetTyping' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetTypingInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setTyping' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SetTypingMutation, SetTypingMutationVariables>;
export const ActiveCallDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ActiveCall' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'activeCall' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ActiveCallQuery, ActiveCallQueryVariables>;
export const ConversationsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Conversations' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConversationsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'conversations' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatConversationFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatConversationFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatConversation' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'matchId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastMessageAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherLastReadMessageId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'videoCalls' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'theirs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConversationsQuery, ConversationsQueryVariables>;
export const ConversationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Conversation' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConversationInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'conversation' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'conversation' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatConversationFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatConversationFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatConversation' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'matchId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastMessageAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'otherLastReadMessageId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'videoCalls' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'theirs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConversationQuery, ConversationQueryVariables>;
export const MessagesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Messages' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MessagesInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'messages' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'hasPreviousPage' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MessagesQuery, MessagesQueryVariables>;
export const UnreadSummaryDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'UnreadSummary' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unreadSummary' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'conversations' } },
                { kind: 'Field', name: { kind: 'Name', value: 'messages' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UnreadSummaryQuery, UnreadSummaryQueryVariables>;
export const IcebreakersDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Icebreakers' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'IcebreakersInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'icebreakers' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'icebreakers' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<IcebreakersQuery, IcebreakersQueryVariables>;
export const TrendingGifsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'TrendingGifs' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'TrendingGifsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'trendingGifs' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TrendingGifsQuery, TrendingGifsQueryVariables>;
export const SearchGifsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SearchGifs' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SearchGifsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'searchGifs' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SearchGifsQuery, SearchGifsQueryVariables>;
export const CallChangedDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'CallChanged' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'callChanged' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'type' } },
                { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'call' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'CallFields' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'videoCalls' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'VideoCallSettingsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CallFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Call' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'callerId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'calleeId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'outgoing' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'answeredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'VideoCallSettingsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'VideoCallSettings' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'theirs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CallChangedSubscription, CallChangedSubscriptionVariables>;
export const MessageAddedDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'MessageAdded' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MessageAddedInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'messageAdded' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'message' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MessageAddedSubscription, MessageAddedSubscriptionVariables>;
export const MessageUnsentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'MessageUnsent' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MessageUnsentInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'messageUnsent' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'message' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatMessageFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatGifFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Gif' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'stillUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ChatMessageFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ChatMessage' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'clientMessageId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'text' } },
          { kind: 'Field', name: { kind: 'Name', value: 'photoUrl' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gif' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ChatGifFields' } }],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceDurationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'voiceWaveform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsentAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unsendableUntil' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'call' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationS' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MessageUnsentSubscription, MessageUnsentSubscriptionVariables>;
export const TypingChangedDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'TypingChanged' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'TypingChangedInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'typingChanged' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'isTyping' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TypingChangedSubscription, TypingChangedSubscriptionVariables>;
export const ConversationReadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'ConversationRead' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConversationReadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'conversationRead' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'receipt' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'lastReadMessageId' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConversationReadSubscription, ConversationReadSubscriptionVariables>;
export const DiscoveryDeckDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'DiscoveryDeck' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DiscoveryDeckInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'discoveryDeck' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DiscoveryDeckFields' } }],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DiscoveryDeckFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DiscoveryDeckOutput' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'cards' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DeckCardFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'pageInfo' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'exhausted' } },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'widened' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'distance' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DiscoveryDeckQuery, DiscoveryDeckQueryVariables>;
export const ExploreDeckDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ExploreDeck' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ExploreDeckInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'exploreDeck' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'ExploreDeckFields' } }],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ExploreDeckFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ExploreDeckOutput' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'cards' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DeckCardFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'pageInfo' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'exhausted' } },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'widened' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'distance' } },
                { kind: 'Field', name: { kind: 'Name', value: 'age' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ExploreDeckQuery, ExploreDeckQueryVariables>;
export const MyBoostDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyBoost' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myBoost' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'boost' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'BoostStatusFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BoostStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'BoostStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'remaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'monthlyAllowance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resetsAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'startsAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'summary' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'views' } },
                { kind: 'Field', name: { kind: 'Name', value: 'likes' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyBoostQuery, MyBoostQueryVariables>;
export const DismissBoostSummaryDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DismissBoostSummary' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DismissBoostSummaryInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'dismissBoostSummary' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'boost' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'BoostStatusFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BoostStatusFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'BoostStatus' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'remaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'monthlyAllowance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resetsAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'active' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'startsAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'endsAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'summary' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'views' } },
                { kind: 'Field', name: { kind: 'Name', value: 'likes' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DismissBoostSummaryMutation, DismissBoostSummaryMutationVariables>;
export const TopPicksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'TopPicks' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'topPicks' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'cards' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DeckCardFields' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'locked' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } }],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'total' } },
                { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
                { kind: 'Field', name: { kind: 'Name', value: 'refreshesAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TopPicksQuery, TopPicksQueryVariables>;
export const MatchesMyCardPreviewDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MatchesMyCardPreview' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myCardPreview' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'card' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'photos' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchesMyCardPreviewQuery, MatchesMyCardPreviewQueryVariables>;
export const MyCardPreviewDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyCardPreview' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myCardPreview' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'card' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'DeckCardFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DeckCardFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DeckCard' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikedYou' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyCardPreviewQuery, MyCardPreviewQueryVariables>;
export const SwipeLimitsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SwipeLimits' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'swipeLimits' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'limits' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SwipeLimitsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SwipeLimitsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SwipeLimits' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'likesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'likesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canRewind' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SwipeLimitsQuery, SwipeLimitsQueryVariables>;
export const SwipeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'Swipe' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SwipeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'swipe' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'swipe' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'action' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'match' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'matchId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'limits' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SwipeLimitsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SwipeLimitsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SwipeLimits' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'likesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'likesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canRewind' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SwipeMutation, SwipeMutationVariables>;
export const RewindDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'Rewind' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'rewind' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'swipe' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'targetId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'action' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'limits' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SwipeLimitsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SwipeLimitsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SwipeLimits' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'likesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'likesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesRemaining' } },
          { kind: 'Field', name: { kind: 'Name', value: 'superLikesResetAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canRewind' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RewindMutation, RewindMutationVariables>;
export const MatchesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Matches' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MatchesInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'matches' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchFields' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Match' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isNew' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canExtend' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchesQuery, MatchesQueryVariables>;
export const MatchDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'Match' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MatchInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'match' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'match' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Match' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isNew' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canExtend' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchQuery, MatchQueryVariables>;
export const LikesYouDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'LikesYou' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'LikesYouInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'likesYou' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'count' } },
                { kind: 'Field', name: { kind: 'Name', value: 'unlocked' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'previews' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } }],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profiles' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'likedAt' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'profile' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LikesYouQuery, LikesYouQueryVariables>;
export const UnseenMatchesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'UnseenMatches' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unseenMatches' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'matches' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Match' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isNew' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canExtend' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UnseenMatchesQuery, UnseenMatchesQueryVariables>;
export const MarkMatchSeenDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'MarkMatchSeen' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'MarkMatchSeenInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'markMatchSeen' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MarkMatchSeenMutation, MarkMatchSeenMutationVariables>;
export const ExtendMatchDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ExtendMatch' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ExtendMatchInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'extendMatch' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'match' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Match' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isNew' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canExtend' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ExtendMatchMutation, ExtendMatchMutationVariables>;
export const UnmatchDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'Unmatch' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UnmatchInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unmatch' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UnmatchMutation, UnmatchMutationVariables>;
export const MatchCreatedDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'MatchCreated' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'matchCreated' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'match' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PublicProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'age' } },
          { kind: 'Field', name: { kind: 'Name', value: 'distanceKm' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'passportPlace' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'countryName' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'recentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verified' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'photos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'video' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
                { kind: 'Field', name: { kind: 'Name', value: 'width' } },
                { kind: 'Field', name: { kind: 'Name', value: 'height' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'topArtists' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'anthem' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MatchFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Match' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isSuperLike' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isNew' } },
          { kind: 'Field', name: { kind: 'Name', value: 'unreadCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canExtend' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastMessage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
                { kind: 'Field', name: { kind: 'Name', value: 'text' } },
                { kind: 'Field', name: { kind: 'Name', value: 'mine' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'other' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MatchProfileFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchCreatedSubscription, MatchCreatedSubscriptionVariables>;
export const MatchRemovedDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'subscription',
      name: { kind: 'Name', value: 'MatchRemoved' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'matchRemoved' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'matchId' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MatchRemovedSubscription, MatchRemovedSubscriptionVariables>;
export const MyPhotosDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyPhotos' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myPhotos' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyPhotoFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyPhotoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Photo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'position' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyPhotosQuery, MyPhotosQueryVariables>;
export const CreatePhotoUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreatePhotoUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreatePhotoUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createPhotoUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'upload' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uploadId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'uploadUrl' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreatePhotoUploadMutation, CreatePhotoUploadMutationVariables>;
export const ConfirmPhotoUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmPhotoUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConfirmPhotoUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmPhotoUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyPhotoFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyPhotoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Photo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'position' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConfirmPhotoUploadMutation, ConfirmPhotoUploadMutationVariables>;
export const DeletePhotoDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeletePhoto' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'DeletePhotoInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deletePhoto' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeletePhotoMutation, DeletePhotoMutationVariables>;
export const ReorderPhotosDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ReorderPhotos' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ReorderPhotosInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reorderPhotos' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'photos' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyPhotoFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyPhotoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Photo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'position' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ReorderPhotosMutation, ReorderPhotosMutationVariables>;
export const MyVideoDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyVideo' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myVideo' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'video' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyVideoFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyVideoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ProfileVideo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'contentType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sizeBytes' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyVideoQuery, MyVideoQueryVariables>;
export const CreateVideoUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateVideoUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateVideoUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createVideoUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'upload' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uploadId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'uploadUrl' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateVideoUploadMutation, CreateVideoUploadMutationVariables>;
export const ConfirmVideoUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmVideoUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConfirmVideoUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmVideoUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'video' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyVideoFields' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyVideoFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'ProfileVideo' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'url' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'width' } },
          { kind: 'Field', name: { kind: 'Name', value: 'height' } },
          { kind: 'Field', name: { kind: 'Name', value: 'contentType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sizeBytes' } },
          { kind: 'Field', name: { kind: 'Name', value: 'moderationStatus' } },
          { kind: 'Field', name: { kind: 'Name', value: 'rejectionReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConfirmVideoUploadMutation, ConfirmVideoUploadMutationVariables>;
export const DeleteVideoDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeleteVideo' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteVideo' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeleteVideoMutation, DeleteVideoMutationVariables>;
export const DiscoverMyProfileDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'DiscoverMyProfile' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myProfile' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'interests' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DiscoverMyProfileQuery, DiscoverMyProfileQueryVariables>;
export const ProfileMeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProfileMe' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'me' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'me' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'ProfileMeFields' } },
                    ],
                  },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myProfile' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyProfileFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProfileMeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'Me' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'birthday' } },
          { kind: 'Field', name: { kind: 'Name', value: 'gender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MyProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pausedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showRecentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideAge' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canHideAgeDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'incognito' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canGoIncognito' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ProfileMeQuery, ProfileMeQueryVariables>;
export const UpdateProfileDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateProfile' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateProfileInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateProfile' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyProfileFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MyProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pausedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showRecentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideAge' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canHideAgeDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'incognito' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canGoIncognito' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateProfileMutation, UpdateProfileMutationVariables>;
export const PauseProfileDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'PauseProfile' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'pauseProfile' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyProfileFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MyProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pausedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showRecentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideAge' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canHideAgeDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'incognito' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canGoIncognito' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PauseProfileMutation, PauseProfileMutationVariables>;
export const ResumeProfileDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ResumeProfile' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'resumeProfile' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'profile' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MyProfileFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MyProfileFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MyProfile' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'company' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heightCm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'interests' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lookingFor' } },
          { kind: 'Field', name: { kind: 'Name', value: 'smoking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'drinking' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workout' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pets' } },
          { kind: 'Field', name: { kind: 'Name', value: 'diet' } },
          { kind: 'Field', name: { kind: 'Name', value: 'zodiac' } },
          { kind: 'Field', name: { kind: 'Name', value: 'religion' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'prompts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'answer' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'paused' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pausedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'school' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGender' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showRecentlyActive' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideAge' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hideDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canHideAgeDistance' } },
          { kind: 'Field', name: { kind: 'Name', value: 'incognito' } },
          { kind: 'Field', name: { kind: 'Name', value: 'canGoIncognito' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ResumeProfileMutation, ResumeProfileMutationVariables>;
export const MyDiscoverySettingsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyDiscoverySettings' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myDiscoverySettings' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'settings' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'DiscoverySettingsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DiscoverySettingsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DiscoverySettings' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'ageMax' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ageMin' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxDistanceKm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGenders' } },
          { kind: 'Field', name: { kind: 'Name', value: 'widenWhenEmpty' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyDiscoverySettingsQuery, MyDiscoverySettingsQueryVariables>;
export const UpdateDiscoverySettingsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateDiscoverySettings' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateDiscoverySettingsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateDiscoverySettings' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'settings' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'DiscoverySettingsFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DiscoverySettingsFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'DiscoverySettings' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'ageMax' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ageMin' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxDistanceKm' } },
          { kind: 'Field', name: { kind: 'Name', value: 'showGenders' } },
          { kind: 'Field', name: { kind: 'Name', value: 'widenWhenEmpty' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateDiscoverySettingsMutation, UpdateDiscoverySettingsMutationVariables>;
export const MyConnectedAccountsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyConnectedAccounts' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myConnectedAccounts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'spotify' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MySpotifyFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MySpotifyFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MySpotify' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'connectedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'topArtists' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'anthem' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyConnectedAccountsQuery, MyConnectedAccountsQueryVariables>;
export const ConnectSpotifyDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConnectSpotify' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConnectSpotifyInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'connectSpotify' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'url' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ConnectSpotifyMutation, ConnectSpotifyMutationVariables>;
export const DisconnectSpotifyDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DisconnectSpotify' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'disconnectSpotify' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DisconnectSpotifyMutation, DisconnectSpotifyMutationVariables>;
export const SpotifyTopTracksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SpotifyTopTracks' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'spotifyTopTracks' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'tracks' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SpotifyTopTracksQuery, SpotifyTopTracksQueryVariables>;
export const SearchSpotifyTracksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SearchSpotifyTracks' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SearchSpotifyTracksInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'searchSpotifyTracks' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'tracks' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SearchSpotifyTracksQuery, SearchSpotifyTracksQueryVariables>;
export const SetSpotifyAnthemDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetSpotifyAnthem' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetSpotifyAnthemInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setSpotifyAnthem' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'spotify' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'MySpotifyFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyArtistFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyArtist' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SpotifyTrackFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SpotifyTrack' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'artists' } },
          { kind: 'Field', name: { kind: 'Name', value: 'imageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'spotifyUrl' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'MySpotifyFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'MySpotify' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'connectedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'topArtists' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyArtistFields' } }],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'anthem' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'FragmentSpread', name: { kind: 'Name', value: 'SpotifyTrackFields' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SetSpotifyAnthemMutation, SetSpotifyAnthemMutationVariables>;
export const BlockUserDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'BlockUser' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'BlockUserInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'blockUser' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BlockUserMutation, BlockUserMutationVariables>;
export const ReportUserDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ReportUser' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ReportUserInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reportUser' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ReportUserMutation, ReportUserMutationVariables>;
export const ReportableContactsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ReportableContacts' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reportableContacts' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'contacts' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'matchId' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'firstName' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'matchedAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'photo' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [
                            { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                            { kind: 'Field', name: { kind: 'Name', value: 'url' } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ReportableContactsQuery, ReportableContactsQueryVariables>;
export const AdminCampaignsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminCampaigns' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaignsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCampaigns' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminCampaignFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCampaignsQuery, AdminCampaignsQueryVariables>;
export const AdminCampaignDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminCampaign' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaignInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCampaign' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'campaign' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminCampaignFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCampaignQuery, AdminCampaignQueryVariables>;
export const AdminCampaignAudienceDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminCampaignAudience' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaignAudienceInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCampaignAudience' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'count' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCampaignAudienceQuery, AdminCampaignAudienceQueryVariables>;
export const AdminCampaignPreviewDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminCampaignPreview' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaignPreviewInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCampaignPreview' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'subject' } },
                { kind: 'Field', name: { kind: 'Name', value: 'html' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCampaignPreviewQuery, AdminCampaignPreviewQueryVariables>;
export const AdminCreateCampaignDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminCreateCampaign' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCreateCampaignInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCreateCampaign' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'campaign' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminCampaignFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCreateCampaignMutation, AdminCreateCampaignMutationVariables>;
export const AdminUpdateCampaignDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminUpdateCampaign' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminUpdateCampaignInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminUpdateCampaign' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'campaign' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminCampaignFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminUpdateCampaignMutation, AdminUpdateCampaignMutationVariables>;
export const AdminTestSendCampaignDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminTestSendCampaign' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminTestSendCampaignInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminTestSendCampaign' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminTestSendCampaignMutation, AdminTestSendCampaignMutationVariables>;
export const AdminScheduleCampaignDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminScheduleCampaign' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminScheduleCampaignInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminScheduleCampaign' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'campaign' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminCampaignFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminScheduleCampaignMutation, AdminScheduleCampaignMutationVariables>;
export const AdminCancelCampaignDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminCancelCampaign' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCancelCampaignInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCancelCampaign' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'campaign' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminCampaignFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminCampaignFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCampaign' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'segment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subjectVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'previewVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelEn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaLabelVi' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ctaUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduledAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'finishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'stats' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'recipients' } },
                { kind: 'Field', name: { kind: 'Name', value: 'queued' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sent' } },
                { kind: 'Field', name: { kind: 'Name', value: 'skipped' } },
                { kind: 'Field', name: { kind: 'Name', value: 'failed' } },
                { kind: 'Field', name: { kind: 'Name', value: 'opened' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCancelCampaignMutation, AdminCancelCampaignMutationVariables>;
export const MarketingEmailConsentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MarketingEmailConsent' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'marketingEmailConsent' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'consent' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'optIn' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'changedAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MarketingEmailConsentQuery, MarketingEmailConsentQueryVariables>;
export const SetMarketingEmailOptInDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetMarketingEmailOptIn' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SetMarketingEmailOptInInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setMarketingEmailOptIn' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'consent' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'optIn' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'changedAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SetMarketingEmailOptInMutation, SetMarketingEmailOptInMutationVariables>;
export const UnsubscribeMarketingEmailDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UnsubscribeMarketingEmail' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UnsubscribeMarketingEmailInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unsubscribeMarketingEmail' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{ kind: 'Field', name: { kind: 'Name', value: 'ok' } }],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UnsubscribeMarketingEmailMutation, UnsubscribeMarketingEmailMutationVariables>;
export const NotificationPreferencesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'NotificationPreferences' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'notificationPreferences' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'preferences' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'newMatch' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'newMessage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'superLike' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'accountUpdates' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<NotificationPreferencesQuery, NotificationPreferencesQueryVariables>;
export const UpdateNotificationPreferencesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateNotificationPreferences' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UpdateNotificationPreferencesInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateNotificationPreferences' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'preferences' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'newMatch' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'newMessage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'superLike' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'accountUpdates' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateNotificationPreferencesMutation,
  UpdateNotificationPreferencesMutationVariables
>;
export const AdminPromoCodesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminPromoCodes' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminPromoCodes' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'promoCodes' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminPromoCodeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminPromoCodeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PromoCode' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'code' } },
          { kind: 'Field', name: { kind: 'Name', value: 'plan' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationDays' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxRedemptions' } },
          { kind: 'Field', name: { kind: 'Name', value: 'redeemedCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'active' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminPromoCodesQuery, AdminPromoCodesQueryVariables>;
export const AdminCreatePromoCodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminCreatePromoCode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCreatePromoCodeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCreatePromoCode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'promoCode' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminPromoCodeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminPromoCodeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PromoCode' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'code' } },
          { kind: 'Field', name: { kind: 'Name', value: 'plan' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationDays' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxRedemptions' } },
          { kind: 'Field', name: { kind: 'Name', value: 'redeemedCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'active' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCreatePromoCodeMutation, AdminCreatePromoCodeMutationVariables>;
export const AdminSetPromoCodeActiveDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminSetPromoCodeActive' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminSetPromoCodeActiveInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminSetPromoCodeActive' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'promoCode' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'AdminPromoCodeFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AdminPromoCodeFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'PromoCode' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'code' } },
          { kind: 'Field', name: { kind: 'Name', value: 'plan' } },
          { kind: 'Field', name: { kind: 'Name', value: 'durationDays' } },
          { kind: 'Field', name: { kind: 'Name', value: 'maxRedemptions' } },
          { kind: 'Field', name: { kind: 'Name', value: 'redeemedCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'active' } },
          { kind: 'Field', name: { kind: 'Name', value: 'note' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminSetPromoCodeActiveMutation, AdminSetPromoCodeActiveMutationVariables>;
export const MySubscriptionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MySubscription' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'mySubscription' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'subscription' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'plan' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'willRenew' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'store' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'managementUrl' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'isTrial' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MySubscriptionQuery, MySubscriptionQueryVariables>;
export const RedeemPromoCodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RedeemPromoCode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'RedeemPromoCodeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'redeemPromoCode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'subscription' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'plan' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'expiresAt' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RedeemPromoCodeMutation, RedeemPromoCodeMutationVariables>;
export const MyInviteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyInvite' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myInvite' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invite' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'code' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'link' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'rewardDays' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'maxRewards' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'rewardedCount' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'pendingCount' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'canApplyCode' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'invited' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyInviteQuery, MyInviteQueryVariables>;
export const ApplyInviteCodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ApplyInviteCode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ApplyInviteCodeInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'applyInviteCode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'invite' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'code' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'link' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'rewardDays' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'maxRewards' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'rewardedCount' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'pendingCount' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'canApplyCode' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'invited' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ApplyInviteCodeMutation, ApplyInviteCodeMutationVariables>;
export const MyBalancesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'MyBalances' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'myBalances' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'balances' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'superLikes' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'boosts' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyBalancesQuery, MyBalancesQueryVariables>;
export const AdminSupportRequestsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'AdminSupportRequests' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminSupportRequestsInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminSupportRequests' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'data' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SupportRequestFields' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'pageInfo' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SupportRequestFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SupportRequest' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accountEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'memberFirstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'appVersion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'platform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'adminNote' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'closedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminSupportRequestsQuery, AdminSupportRequestsQueryVariables>;
export const AdminCloseSupportRequestDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AdminCloseSupportRequest' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'AdminCloseSupportRequestInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'adminCloseSupportRequest' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'request' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'FragmentSpread', name: { kind: 'Name', value: 'SupportRequestFields' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SupportRequestFields' },
      typeCondition: { kind: 'NamedType', name: { kind: 'Name', value: 'SupportRequest' } },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'message' } },
          { kind: 'Field', name: { kind: 'Name', value: 'email' } },
          { kind: 'Field', name: { kind: 'Name', value: 'accountEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'memberFirstName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'appVersion' } },
          { kind: 'Field', name: { kind: 'Name', value: 'platform' } },
          { kind: 'Field', name: { kind: 'Name', value: 'locale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'adminNote' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'closedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AdminCloseSupportRequestMutation, AdminCloseSupportRequestMutationVariables>;
export const SubmitSupportRequestDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SubmitSupportRequest' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'SubmitSupportRequestInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'submitSupportRequest' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'request' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [{ kind: 'Field', name: { kind: 'Name', value: 'id' } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SubmitSupportRequestMutation, SubmitSupportRequestMutationVariables>;
export const CreateSupportScreenshotUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateSupportScreenshotUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'CreateSupportScreenshotUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createSupportScreenshotUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'upload' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'uploadUrl' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'file' },
                        selectionSet: {
                          kind: 'SelectionSet',
                          selections: [{ kind: 'Field', name: { kind: 'Name', value: 'id' } }],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateSupportScreenshotUploadMutation,
  CreateSupportScreenshotUploadMutationVariables
>;
export const ConfirmSupportScreenshotUploadDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ConfirmSupportScreenshotUpload' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ConfirmSupportScreenshotUploadInput' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'confirmSupportScreenshotUpload' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: { kind: 'Variable', name: { kind: 'Name', value: 'input' } },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'file' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ConfirmSupportScreenshotUploadMutation,
  ConfirmSupportScreenshotUploadMutationVariables
>;
