import { registerEnumType } from '@nestjs/graphql';

import { AuthProvider, FacebookTokenKind, ConsentDocument, DevicePlatform, Gender, Locale, LookingFor, Smoking, Drinking, Workout, Pets, Diet, Zodiac, Religion, MemberStatus, OnboardingStep, FileFeatureType, FileStatus, PermissionKey, Privilege, RoleName, SwipeAction, TwoFactorMethod, SubscriptionTier, SubscriptionStore, StoreEnvironment, StoreTransactionStatus, EntitlementStatus, StoreOfferType, EntitlementSource, ReferralStatus, ConsumableKind } from '@repo/core';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';

// Register all enums used in GraphQL schema (code-first approach).
// Import this file once in AppModule to ensure enums are registered before schema generation.
//
// Most enums live in @repo/core because web and mobile share them.
// Only this registration is Nest-specific, so only it stays here.
registerEnumType(Privilege, {
  name: 'Privilege',
  description: 'Numeric privilege flags for access control',
});

registerEnumType(RoleName, {
  name: 'RoleName',
  description: 'Seeded staff roles',
});

registerEnumType(PermissionKey, {
  name: 'PermissionKey',
  description: 'Permission keys used by the policy guards',
});

registerEnumType(TwoFactorMethod, {
  name: 'TwoFactorMethod',
  description: 'Two-factor authentication method',
});

registerEnumType(FileStatus, {
  name: 'FileStatus',
  description: 'Lifecycle of an uploaded file',
});

registerEnumType(FileFeatureType, {
  name: 'FileFeatureType',
  description: 'Feature surface an uploaded file belongs to',
});

// ── Stored on a row ─────────────────────────────────────────────────────────
//
// Internal state rather than anything a member chooses, but the generated
// Prisma models expose them, so they must be registered too.

registerEnumType(AdminAuditAction, {
  name: 'AdminAuditAction',
  description: 'Action recorded by the admin audit log',
});

registerEnumType(AdminAuditEntity, {
  name: 'AdminAuditEntity',
  description: 'Entity type recorded by the admin audit log',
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
