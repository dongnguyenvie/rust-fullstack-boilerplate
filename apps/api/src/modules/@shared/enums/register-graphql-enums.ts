import { registerEnumType } from '@nestjs/graphql';

import { AuthProvider, FacebookTokenKind, ConsentDocument, DevicePlatform, Gender, Locale, LookingFor, Smoking, Drinking, Workout, Pets, Diet, Zodiac, Religion, MemberStatus, OnboardingStep, FileFeatureType, FileStatus, PermissionKey, RoleName, SwipeAction, SubscriptionTier, SubscriptionStore, StoreEnvironment, StoreTransactionStatus, EntitlementStatus, StoreOfferType, EntitlementSource, ReferralStatus, ConsumableKind, PhotoModerationStatus, LegalDocumentType } from '@repo/core';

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
registerEnumType(FacebookTokenKind, { name: 'FacebookTokenKind', description: 'Kind of Facebook token sent for sign-in' });
registerEnumType(DevicePlatform, { name: 'DevicePlatform', description: 'Client platform of a session' });
registerEnumType(ConsentDocument, { name: 'ConsentDocument', description: 'Legal document a member consents to' });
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
registerEnumType(StoreTransactionStatus, { name: 'StoreTransactionStatus', description: 'State of a store subscription' });
registerEnumType(StoreOfferType, { name: 'StoreOfferType', description: 'How a store transaction was discounted' });
registerEnumType(EntitlementSource, { name: 'EntitlementSource', description: 'What granted a plan' });
registerEnumType(ReferralStatus, { name: 'ReferralStatus', description: 'State of an invite' });
registerEnumType(ConsumableKind, { name: 'ConsumableKind', description: 'What a consumable pack credits' });
registerEnumType(EntitlementStatus, { name: 'EntitlementStatus', description: 'State of a granted plan' });
registerEnumType(PhotoModerationStatus, { name: 'PhotoModerationStatus', description: 'Moderation status of a profile photo' });
registerEnumType(LegalDocumentType, { name: 'LegalDocumentType', description: 'Versioned legal document' });
