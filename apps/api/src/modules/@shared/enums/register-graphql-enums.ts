import { registerEnumType } from '@nestjs/graphql';

import {
  AuthProvider,
  FacebookTokenKind,
  ConsentDocument,
  DevicePlatform,
  Gender,
  Locale,
  LookingFor,
  Smoking,
  Drinking,
  Workout,
  Pets,
  Diet,
  Zodiac,
  Religion,
  MemberStatus,
  OnboardingStep,
  FileFeatureType,
  FileStatus,
  PermissionKey,
  RoleName,
  SwipeAction,
  SubscriptionTier,
  SubscriptionStore,
  StoreEnvironment,
  StoreTransactionStatus,
  EntitlementStatus,
  StoreOfferType,
  EntitlementSource,
  ReferralStatus,
  ConsumableKind,
  PhotoModerationStatus,
  LegalDocumentType,
  CallStatus,
  CallEndReason,
  CallEventType,
  MessageKind,
  MessageStatus,
  ReportReason,
  ReportContext,
  ReportStatus,
  ReportResolution,
  ModerationPriority,
  UserFlagType,
  ContactKind,
  PhotoReviewKind,
  PhotoReviewStatus,
  ModerationDecision,
  ModerationActionType,
  ClearableField,
  QueueItemType,
  ReportDecision,
  DismissReason,
  AppealStatus,
  AppealDecision,
  VerificationPose,
  MemberVerificationStatus,
  VerificationMethod,
  SupportCategory,
  SupportRequestStatus,
  DataExportStatus,
  AdminStatus,
  AdminMetric,
  MetricAggregation,
  MarketingConsentSource,
  CampaignSegment,
  CampaignStatus,
  OAuthClient,
  MemberConsentSource,
} from '@repo/core';

// Register all enums used in GraphQL schema (code-first approach).
// Import this file once in AppModule to ensure enums are registered before schema generation.
//
// ENG-104: this file registers the @repo/core enums (the ones a client needs).
// An api-only enum lives in its <module>.constants.ts and is registered there,
// right after its declaration.
registerEnumType(RoleName, {
  name: 'RoleName',
  description: 'Admin account roles',
});

registerEnumType(PermissionKey, {
  name: 'PermissionKey',
  description: 'Permission keys used by the policy guards',
});

registerEnumType(FileStatus, {
  name: 'FileStatus',
  description: 'Lifecycle of an uploaded file',
});

registerEnumType(FileFeatureType, {
  name: 'FileFeatureType',
  description: 'Feature surface an uploaded file belongs to',
});

registerEnumType(AuthProvider, { name: 'AuthProvider', description: 'How a member signs in' });
registerEnumType(FacebookTokenKind, {
  name: 'FacebookTokenKind',
  description: 'Kind of Facebook token sent for sign-in',
});
registerEnumType(DevicePlatform, { name: 'DevicePlatform', description: 'Client platform of a session' });
registerEnumType(ConsentDocument, {
  name: 'ConsentDocument',
  description: 'Legal document a member consents to',
});
registerEnumType(MemberStatus, { name: 'MemberStatus', description: 'Member account lifecycle status' });
registerEnumType(Gender, { name: 'Gender', description: 'Member gender, also used for who to meet' });
registerEnumType(OnboardingStep, { name: 'OnboardingStep', description: 'Onboarding step, in order' });
registerEnumType(Locale, { name: 'Locale', description: 'UI and email language' });
registerEnumType(LookingFor, { name: 'LookingFor', description: 'What a member is looking for' });
registerEnumType(Smoking, { name: 'Smoking', description: 'Lifestyle: smoking (PRO-80)' });
registerEnumType(Drinking, { name: 'Drinking', description: 'Lifestyle: drinking (PRO-80)' });
registerEnumType(Workout, { name: 'Workout', description: 'Lifestyle: workout (PRO-80)' });
registerEnumType(Pets, { name: 'Pets', description: 'Lifestyle: pets (PRO-80)' });
registerEnumType(Diet, { name: 'Diet', description: 'Lifestyle: diet (PRO-80)' });
registerEnumType(Zodiac, { name: 'Zodiac', description: 'Lifestyle: zodiac sign (PRO-80)' });
registerEnumType(Religion, { name: 'Religion', description: 'Lifestyle: religion (PRO-80)' });
registerEnumType(SwipeAction, { name: 'SwipeAction', description: 'Like, pass or super like' });
registerEnumType(SubscriptionTier, { name: 'SubscriptionTier', description: 'Free, Plus, Gold or Platinum' });
registerEnumType(SubscriptionStore, { name: 'SubscriptionStore', description: 'App Store or Google Play' });
registerEnumType(StoreEnvironment, { name: 'StoreEnvironment', description: 'Store sandbox or production' });
registerEnumType(StoreTransactionStatus, {
  name: 'StoreTransactionStatus',
  description: 'State of a store subscription',
});
registerEnumType(StoreOfferType, {
  name: 'StoreOfferType',
  description: 'How a store transaction was discounted',
});
registerEnumType(EntitlementSource, { name: 'EntitlementSource', description: 'What granted a plan' });
registerEnumType(ReferralStatus, { name: 'ReferralStatus', description: 'State of an invite' });
registerEnumType(ConsumableKind, { name: 'ConsumableKind', description: 'What a consumable pack credits' });
registerEnumType(EntitlementStatus, { name: 'EntitlementStatus', description: 'State of a granted plan' });
registerEnumType(PhotoModerationStatus, {
  name: 'PhotoModerationStatus',
  description: 'Moderation status of a profile photo',
});
registerEnumType(LegalDocumentType, { name: 'LegalDocumentType', description: 'Versioned legal document' });

registerEnumType(CallStatus, { name: 'CallStatus', description: 'Video call state (CHA-108)' });
registerEnumType(CallEndReason, {
  name: 'CallEndReason',
  description: 'Why a call ended without a hang-up (CHA-113, CHA-115)',
});
registerEnumType(CallEventType, { name: 'CallEventType', description: 'Video call event (CHA-118)' });
registerEnumType(MessageKind, {
  name: 'MessageKind',
  description: 'Text, photo, GIF, voice message or call log entry (CHA-5)',
});
registerEnumType(MessageStatus, {
  name: 'MessageStatus',
  description: 'Delivery state of a message for its sender (CHA-11)',
});
registerEnumType(ReportReason, {
  name: 'ReportReason',
  description: 'Why a member is reported (safety.md Reasons)',
});
registerEnumType(ReportContext, {
  name: 'ReportContext',
  description: 'Where a report was filed from (SAF-9)',
});
registerEnumType(ReportStatus, { name: 'ReportStatus', description: 'Moderation state of a report' });
registerEnumType(ReportResolution, {
  name: 'ReportResolution',
  description: 'How moderation closed a report (MOD-15)',
});
registerEnumType(ModerationPriority, { name: 'ModerationPriority', description: 'Queue priority (MOD-13)' });
registerEnumType(UserFlagType, {
  name: 'UserFlagType',
  description: 'Automatic safety flag on a member (moderation.md Flags)',
});
registerEnumType(ContactKind, {
  name: 'ContactKind',
  description: 'What a contact hash was made from (SAF-49)',
});
registerEnumType(PhotoReviewKind, {
  name: 'PhotoReviewKind',
  description: 'Profile photo, chat photo or profile video (MOD-11, MOD-71)',
});
registerEnumType(PhotoReviewStatus, {
  name: 'PhotoReviewStatus',
  description: 'Screening state of a photo (MOD-3..6)',
});
registerEnumType(ModerationDecision, {
  name: 'ModerationDecision',
  description: 'Moderator decision on a queued photo or verification request',
});
registerEnumType(ModerationActionType, {
  name: 'ModerationActionType',
  description: 'Sanction or its lifting (moderation.md Actions)',
});
registerEnumType(ClearableField, {
  name: 'ClearableField',
  description: 'Profile text field `clear_content` blanks',
});
registerEnumType(QueueItemType, {
  name: 'QueueItemType',
  description: 'Moderator queue item a claim holds (MOD-12)',
});
registerEnumType(ReportDecision, {
  name: 'ReportDecision',
  description: 'Dismiss a report or act on its target (MOD-15)',
});
registerEnumType(DismissReason, {
  name: 'DismissReason',
  description: 'How a dismissed report is stored (MOD-15)',
});
registerEnumType(AppealStatus, {
  name: 'AppealStatus',
  description: 'State of a ban or suspension appeal (MOD-81)',
});
registerEnumType(AppealDecision, {
  name: 'AppealDecision',
  description: 'Moderator decision on an appeal (MOD-85)',
});
registerEnumType(VerificationPose, {
  name: 'VerificationPose',
  description: 'Pose a verification selfie must show (MOD-60)',
});
registerEnumType(MemberVerificationStatus, {
  name: 'MemberVerificationStatus',
  description: "A member's verification state (MOD-63)",
});
registerEnumType(VerificationMethod, {
  name: 'VerificationMethod',
  description: 'Moderator or automatic check (MOD-68)',
});
registerEnumType(SupportCategory, { name: 'SupportCategory', description: 'Topic of a support request' });
registerEnumType(SupportRequestStatus, {
  name: 'SupportRequestStatus',
  description: 'Support request status',
});
registerEnumType(DataExportStatus, {
  name: 'DataExportStatus',
  description: 'State of a personal data export (ACC-140)',
});
registerEnumType(AdminStatus, {
  name: 'AdminStatus',
  description: 'Whether a staff account can sign in (ACC-80..85)',
});
registerEnumType(AdminMetric, {
  name: 'AdminMetric',
  description: 'Metric of the admin dashboard (ADM-40..48)',
});
registerEnumType(MetricAggregation, {
  name: 'MetricAggregation',
  description: 'How daily values make the period value',
});
registerEnumType(MarketingConsentSource, { name: 'MarketingConsentSource' });
registerEnumType(CampaignSegment, { name: 'CampaignSegment' });
registerEnumType(CampaignStatus, { name: 'CampaignStatus' });
registerEnumType(OAuthClient, {
  name: 'OAuthClient',
  description: 'App that started an account connection (PRO-160)',
});
registerEnumType(MemberConsentSource, { name: 'MemberConsentSource' });
