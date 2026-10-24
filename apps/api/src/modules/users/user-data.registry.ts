/**
 * ACC-61, ENG-129: what the account purge does to every Prisma model. Tables hold member ids as
 * bare uuid columns (no cross-module foreign keys), so this list is the only place that says a
 * table is covered. `pnpm --filter api check:user-data` fails when a model is missing here, when a
 * model with a member-id column is marked `none`, or when a `purge` file does not delete the model.
 *
 * - `purge`: the file (under src/modules) that deletes the member's rows, from the purge job or a
 *   `users.purged` listener.
 * - `keep`: the rows outlive the purge on purpose; the reason says why.
 * - `none`: the model holds no member data.
 */
export type UserDataFate = { purge: string } | { keep: string } | { none: true };

const none = { none: true } as const;

export const USER_DATA_REGISTRY: Record<string, UserDataFate> = {
  // users, auth
  User: { keep: 'Anonymised tombstone so reports, bans and audit rows keep their reference (ACC-61).' },
  Identity: { purge: 'users/services/account-purge.service.ts' },
  Session: { purge: 'users/services/account-purge.service.ts' },
  Consent: { purge: 'users/services/account-purge.service.ts' },
  UnderageBlock: { keep: 'Hash of an identity that failed the age check; blocks it for 365 days (ACC-74).' },
  DataExport: { purge: 'users/services/data-export.service.ts' },
  Passport: { purge: 'users/passport/passport.service.ts' },
  PassportRecent: { purge: 'users/passport/passport.service.ts' },
  File: { purge: 'users/services/account-purge.service.ts' },
  Photo: { purge: 'users/services/account-purge.service.ts' },
  ProfileVideo: { purge: 'users/services/account-purge.service.ts' },

  // profiles
  Profile: { purge: 'profiles/profiles.service.ts' },
  DiscoveryPreference: { purge: 'profiles/profiles.service.ts' },
  ProfilePrompt: { purge: 'profiles/profiles.service.ts' },
  ConnectedAccount: { purge: 'profiles/spotify/spotify.service.ts' },

  // discovery, swipes, matches, chats
  Boost: { purge: 'discovery/services/boost.service.ts' },
  TopPick: { purge: 'discovery/services/top-picks.service.ts' },
  Swipe: { purge: 'swipes/swipes.service.ts' },
  SwipeRewind: { purge: 'swipes/swipes.service.ts' },
  Match: { keep: 'Ended, never deleted, so the pair never matches again (MAT-6).' },
  Conversation: { keep: 'Closed on deletion and removed by the chat purge 180 days later (CHA-27).' },
  ConversationMember: { keep: 'Goes with its conversation (CHA-27).' },
  Message: { keep: 'Goes with its conversation (CHA-27); report evidence until then (CHA-93).' },
  CallSession: { keep: 'Goes with its conversation (CHA-27).' },

  // safety, moderation
  Block: { purge: 'safety/safety.service.ts' },
  Report: { keep: 'Moderation record (SAF-12).' },
  ReportSnapshot: { keep: 'Evidence must survive the purge (SAF-12, SAF-34).' },
  UserFlag: { keep: 'Moderation record (SAF-18).' },
  OffensiveSendConfirmation: { purge: 'safety/services/safety-flags.service.ts' },
  ContactBlock: { purge: 'safety/services/contact-blocks.service.ts' },
  ContactIdentityHash: { purge: 'safety/services/contact-blocks.service.ts' },
  ContactIndexState: { purge: 'safety/services/contact-blocks.service.ts' },
  PhotoReview: { keep: 'Moderation record; the hash blocks re-uploads (MOD-9).' },
  ModerationAction: { keep: 'Sanction history (moderation.md Actions).' },
  BanEntry: { keep: 'The ban list must outlive the account (ACC-70).' },
  BanAppeal: { keep: 'Kept like the action it appeals (MOD-80).' },
  ModerationClaim: none,
  VerificationRequest: { purge: 'moderation/services/verification.service.ts' },

  // notifications, marketing
  PushToken: { purge: 'notifications/notifications.service.ts' },
  NotificationPreference: { purge: 'notifications/notifications.service.ts' },
  MarketingConsent: { purge: 'notifications/marketing/marketing-consent.service.ts' },
  MarketingConsentEvent: { purge: 'notifications/marketing/marketing-consent.service.ts' },
  CampaignDelivery: { purge: 'notifications/marketing/marketing-consent.service.ts' },
  EmailSuppression: { keep: 'Hash of a bounced address; must outlive the purge (MKT-18).' },
  Campaign: none,

  // subscriptions
  StoreTransaction: { purge: 'subscriptions/subscriptions.service.ts' },
  Entitlement: { purge: 'subscriptions/subscriptions.service.ts' },
  BalanceLedgerEntry: { purge: 'subscriptions/consumables/balance.service.ts' },
  StoreNotification: none,
  PromoCode: none,
  PromoRedemption: { purge: 'subscriptions/referrals/referrals.service.ts' },
  InviteCode: { purge: 'subscriptions/referrals/referrals.service.ts' },
  Referral: { purge: 'subscriptions/referrals/referrals.service.ts' },

  // support
  SupportRequest: { keep: 'Support history, like anonymous submissions (APP-15).' },

  // admin, app-config: staff and product data, no member rows
  AdminAccount: none,
  AdminRecoveryCode: none,
  AdminSession: none,
  AdminAuditEvent: { keep: 'Accountability log; before/after are redacted at write time (ADM-6).' },
  DailyMetric: none,
  AppConfig: none,
  LegalDocument: none,
};
