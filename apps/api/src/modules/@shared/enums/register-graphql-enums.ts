import { registerEnumType } from '@nestjs/graphql';
import { CoreEnums } from '@repo/core';

type CoreEnumName = keyof typeof CoreEnums;

/**
 * ENG-546: optional GraphQL descriptions of the core enums, by name. An enum without an entry is
 * still registered; a removed enum fails typecheck here until its entry goes too.
 */
const ENUM_DESCRIPTIONS: Partial<Record<CoreEnumName, string>> = {
  AdminMetric: 'Metric of the admin dashboard (ADM-40..48)',
  AdminStatus: 'Whether a staff account can sign in (ACC-80..85)',
  AppealDecision: 'Moderator decision on an appeal (MOD-85)',
  AppealStatus: 'State of a ban or suspension appeal (MOD-81)',
  AuthProvider: 'How a member signs in',
  CallEndReason: 'Why a call ended without a hang-up (CHA-113, CHA-115)',
  CallEventType: 'Video call event (CHA-118)',
  CallStatus: 'Video call state (CHA-108)',
  ClearableField: 'Profile text field `clear_content` blanks',
  ConsentDocument: 'Legal document a member consents to',
  ConsumableKind: 'What a consumable pack credits',
  ContactKind: 'What a contact hash was made from (SAF-49)',
  DataExportStatus: 'State of a personal data export (ACC-140)',
  DevicePlatform: 'Client platform of a session',
  Diet: 'Lifestyle: diet (PRO-80)',
  DismissReason: 'How a dismissed report is stored (MOD-15)',
  Drinking: 'Lifestyle: drinking (PRO-80)',
  EntitlementSource: 'What granted a plan',
  EntitlementStatus: 'State of a granted plan',
  FacebookTokenKind: 'Kind of Facebook token sent for sign-in',
  FileFeatureType: 'Feature surface an uploaded file belongs to',
  FileStatus: 'Lifecycle of an uploaded file',
  Gender: 'Member gender, also used for who to meet',
  LegalDocumentType: 'Versioned legal document',
  Locale: 'UI and email language',
  LookingFor: 'What a member is looking for',
  MemberStatus: 'Member account lifecycle status',
  MemberVerificationStatus: "A member's verification state (MOD-63)",
  MessageKind: 'Text, photo, GIF, voice message or call log entry (CHA-5)',
  MessageStatus: 'Delivery state of a message for its sender (CHA-11)',
  MetricAggregation: 'How daily values make the period value',
  ModerationActionType: 'Sanction or its lifting (moderation.md Actions)',
  ModerationDecision: 'Moderator decision on a queued photo or verification request',
  ModerationPriority: 'Queue priority (MOD-13)',
  OAuthClient: 'App that started an account connection (PRO-160)',
  OnboardingStep: 'Onboarding step, in order',
  PermissionKey: 'Permission keys used by the policy guards',
  Pets: 'Lifestyle: pets (PRO-80)',
  PhotoModerationStatus: 'Moderation status of a profile photo',
  PhotoReviewKind: 'Profile photo, chat photo or profile video (MOD-11, MOD-71)',
  PhotoReviewStatus: 'Screening state of a photo (MOD-3..6)',
  QueueItemType: 'Moderator queue item a claim holds (MOD-12)',
  ReferralStatus: 'State of an invite',
  Religion: 'Lifestyle: religion (PRO-80)',
  ReportContext: 'Where a report was filed from (SAF-9)',
  ReportDecision: 'Dismiss a report or act on its target (MOD-15)',
  ReportReason: 'Why a member is reported (safety.md Reasons)',
  ReportResolution: 'How moderation closed a report (MOD-15)',
  ReportStatus: 'Moderation state of a report',
  RoleName: 'Admin account roles',
  Smoking: 'Lifestyle: smoking (PRO-80)',
  StoreEnvironment: 'Store sandbox or production',
  StoreOfferType: 'How a store transaction was discounted',
  StoreTransactionStatus: 'State of a store subscription',
  SubscriptionStore: 'App Store or Google Play',
  SubscriptionTier: 'Free, Plus, Gold or Platinum',
  SupportCategory: 'Topic of a support request',
  SupportRequestStatus: 'Support request status',
  SwipeAction: 'Like, pass or super like',
  UserFlagType: 'Automatic safety flag on a member (moderation.md Flags)',
  VerificationMethod: 'Moderator or automatic check (MOD-68)',
  VerificationPose: 'Pose a verification selfie must show (MOD-60)',
  Workout: 'Lifestyle: workout (PRO-80)',
  Zodiac: 'Lifestyle: zodiac sign (PRO-80)',
};

// ENG-546: every enum exported from packages/core/src/enums is registered here under its export
// name, so a new core enum needs no line in this file. Imported once by AppModule and by
// scripts/generate-schema.ts, before the schema is built. Nest emits only the enums a field uses, so
// a registered enum no field uses stays out of schema.gql. An api-only enum lives in its
// <module>.constants.ts and is registered right after its declaration (ENG-104); a field typed by an
// unregistered enum makes schema generation throw.
for (const [name, values] of Object.entries(CoreEnums) as [CoreEnumName, object][]) {
  registerEnumType(values, { name, description: ENUM_DESCRIPTIONS[name] });
}
