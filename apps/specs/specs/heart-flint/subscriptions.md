---
title: Subscriptions
description: Free / Plus / Gold / Platinum entitlements, Super Like and Boost packs, App Store and Google Play in-app purchase, server verification and notifications, grace, expiry and refunds.
order: 24
prefixes: [SUB]
covers: 'Tiers and quotas (SUB-2), entitlements, in-app purchase verification, store notifications, grace / expiry / refund, free trial, promo codes, invite rewards, Platinum, Super Like and Boost packs'
---

# Subscriptions

Principle 7: real money goes through the app stores. The server verifies receipts
and grants entitlements; it never takes a card. Phase: 🟢 MVP.

## Entitlements

| Entitlement | Free | Plus | Gold | Platinum |
|---|---|---|---|---|
| Likes per rolling 12 h | 50 | Unlimited | Unlimited | Unlimited |
| Super likes per day | 1 | 5 | 5 | 10 |
| Rewind last swipe | – | ✅ | ✅ | ✅ |
| See who liked me and like back (MAT-27, MAT-28) | Count + blurred tiles | Count + blurred tiles | ✅ | ✅ |
| Hide my age / distance (DIS-85..89, `HIDE_AGE_DISTANCE`) | – | ✅ | ✅ | ✅ |
| Incognito: only people I liked see me (DIS-90..94, `INCOGNITO`) | – | ✅ | ✅ | ✅ |
| Boost: shown first nearby for 30 min (DIS-100..107, `BOOSTS` quota) | – | 1 per month | 1 per month | 2 per month |
| Passport: swipe in another city (DIS-110..117, `PASSPORT`) | – | ✅ | ✅ | ✅ |
| Priority likes: my likes are listed first in the other member's likes-you after super likes (SUB-39, `PRIORITY_LIKES`) | – | – | – | ✅ |
| Likes I sent in the last 7 days (SUB-40, `SENT_LIKES`) | – | – | – | ✅ |
| Top Picks: the whole daily set, like from the grid (DIS-120..126, `TOP_PICKS`) | First pick + blurred tiles | First pick + blurred tiles | ✅ | ✅ |
| Explore themed decks (DIS-130..134) | ✅ | ✅ | ✅ | ✅ |
| Priority in discovery | – | – | ⏳ Later | ⏳ Later |

| Rule | Value |
|---|---|
| SUB-1 | Free likes: 50 per rolling 12 h (DIS-30, DIS-31); every paid tier unlimited (DIS-33). DIS owns the behaviour. |
| SUB-2 | **Tiers and quotas are defined here and nowhere else.** Tiers: `FREE`, `PLUS`, `GOLD`, `PLATINUM` (`SubscriptionTier` in `@repo/core`). Quotas per tier are `TIER_QUOTAS` in `@repo/core`: likes per rolling 12 h Free 50, paid unlimited; super likes per day Free 1, Plus 5, Gold 5, Platinum 10, reset at local midnight in the member's time zone (DIS-40, DIS-41); Boosts per month Free 0, Plus 1, Gold 1, Platinum 2 (SUB-22). Capabilities per tier are `TIER_ENTITLEMENTS` (the table above). Other rules cite SUB-2 or an entitlement instead of listing tiers or numbers. |
| SUB-3 | Rewind needs the `REWIND` entitlement (every paid tier); limits and refusals are DIS-50 to DIS-55 (`ENTITLEMENT_REQUIRED`, `REWIND_NOT_ALLOWED`). |
| SUB-4 | Entitlements are computed server-side from the member's subscriptions: `tier` = highest active one (P7.3). Clients cache the result but the API enforces every paid feature. |
| SUB-22 | Boosts included with the plan: Free 0, Plus 1, Gold 1, Platinum 2 per calendar month in the member's time zone (DIS-100), `TIER_QUOTAS[tier].BOOSTS`. They do not carry over; a lapsed plan grants none, and a Boost already running finishes. Purchased Boosts are spent after the monthly allowance (SUB-44). |
| SUB-5 | Gold includes everything in Plus; Platinum includes everything in Gold (SUB-37). Prices are configured in the store consoles, not in the API; the app shows localised prices from the store. |

## Products

| Product id | Tier | Period |
|---|---|---|
| `hf_plus_1m` | Plus | 1 month |
| `hf_plus_6m` | Plus | 6 months |
| `hf_gold_1m` | Gold | 1 month |
| `hf_gold_6m` | Gold | 6 months |
| `hf_plus_12m` | Plus | 12 months |
| `hf_gold_12m` | Gold | 12 months |
| `hf_platinum_1m` | Platinum | 1 month |
| `hf_platinum_6m` | Platinum | 6 months |
| `hf_platinum_12m` | Platinum | 12 months |

Same ids on App Store and Google Play. All are auto-renewing subscriptions in one
subscription group per store (so a member has at most one active plan per store).
Free trial, store offer codes, server promo codes and invite rewards are below.

## Purchase and verification

| Rule | Value |
|---|---|
| SUB-6 | Purchase happens in the mobile app through the store's native sheet (via StoreKit 2 / Play Billing). The web app cannot buy ([Web](/specs/heart-flint/web)). |
| SUB-7 | After a purchase the app sends the receipt to the server: `verifyAppStorePurchase(input: { signedTransaction })` for Apple, `verifyPlayPurchase(input: { productId, purchaseToken })` for Google; both answer `{ subscription }` (the member's plan after the purchase). Only products in the catalog are accepted (`UNKNOWN_PRODUCT`); a receipt without the member's `appAccountToken`, or one the store did not sign, is `INVALID_PURCHASE`. Apple: signed transaction (JWS) verified with the App Store Server API. Google: purchase token verified with the Play Developer API (`purchases.subscriptionsv2.get`); the token's product must equal `productId` and its `obfuscatedExternalAccountId` the member id, otherwise `INVALID_PURCHASE` / `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT`. The server **acknowledges** the Play purchase itself (`purchases.subscriptions.acknowledge`, within Play's 3-day window) once access is recorded, also when the purchase first arrives by RTDN; a failed acknowledge answers `STORE_UNAVAILABLE` so the app retries. The app finishes the transaction **only after** the server confirms. A `linkedPurchaseToken` (upgrade, downgrade, resubscribe) ends the old purchase's entitlement so one stays active. Pending purchases (slow payment methods) grant nothing until Play reports them active. With `APP_ENV=production` an Apple transaction or notification signed for the `Sandbox` environment grants nothing: verify and restore answer `INVALID_PURCHASE`, a sandbox notification or reconciliation result (SUB-12, SUB-14) is acknowledged and ignored, unless `APP_STORE_ACCEPT_SANDBOX=true` (default `false`; set it while App Review tests purchases, which it does in sandbox against the production server). Outside production sandbox is the normal environment. |
| SUB-8 | The server stores the store's `originalTransactionId` / purchase token, unique per store. One store subscription belongs to exactly **one** member (P7.5): presenting a receipt bound to another member returns `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT` and grants nothing. |
| SUB-9 | A purchase is bound to the account by `appAccountToken` (Apple) / `obfuscatedAccountId` (Google), both set to a per-member UUID at purchase time. |
| SUB-10 | **Restore purchases** is in Settings: `restorePurchases(input: { store, signedTransactions, purchaseTokens })` → `{ subscription }` re-runs SUB-7 for each; transactions that fail or belong to another member are skipped, and it fails only if none could be restored. |
| SUB-11 | The client can never set a tier; only `verifyPurchase` and store server notifications can. |

## Server notifications

Apple handling: `SUBSCRIBED`, `DID_RENEW`, `DID_CHANGE_RENEWAL_STATUS`, `DID_CHANGE_RENEWAL_PREF`, `DID_FAIL_TO_RENEW` (subtype `GRACE_PERIOD` keeps access), `GRACE_PERIOD_EXPIRED`, `EXPIRED`, `REFUND`, `REFUND_REVERSED`, `REVOKE`, `RENEWAL_EXTENDED`; others are stored and acknowledged. `REFUND` and `REVOKE` remove access at once. Production also accepts Sandbox signed data (App Review, TestFlight). Config: `APP_STORE_BUNDLE_ID`, `APP_STORE_ISSUER_ID`, `APP_STORE_KEY_ID`, `APP_STORE_PRIVATE_KEY`, `APP_STORE_ENVIRONMENT`, `APP_STORE_APP_APPLE_ID`, `APP_STORE_ROOT_CERTS`. Google config: `GOOGLE_PLAY_PACKAGE_NAME`, `GOOGLE_PLAY_SERVICE_ACCOUNT` (base64 JSON key), `GOOGLE_PLAY_PUBSUB_AUDIENCE`, `GOOGLE_PLAY_PUBSUB_SERVICE_ACCOUNT_EMAIL`; Play states map as active/cancelled-with-time-left → `active`, in grace → `grace`, on hold and paused → `on_hold`, expired → `expired`. Without API credentials (local development) state comes from the verified signed transaction alone; without root certificates nothing is accepted.

| Rule | Value |
|---|---|
| SUB-12 | Apple: App Store Server Notifications v2 at `POST /webhooks/app-store` (body `{ signedPayload }`; a forged payload gets 401, a processing failure gets 5xx so Apple retries). Google: Real-time Developer Notifications via Pub/Sub push at `/webhooks/google-play`. Both verify signatures/tokens and are idempotent by notification id (Pub/Sub `messageId` for Google). The Pub/Sub push carries a Google-signed JWT: its audience must be `GOOGLE_PLAY_PUBSUB_AUDIENCE` and its email `GOOGLE_PLAY_PUBSUB_SERVICE_ACCOUNT_EMAIL`, else 401 (also when either is unset); a malformed message gets 400, a processing failure 5xx so Pub/Sub retries. Every `subscriptionNotification` re-fetches the subscription (purchased, renewed, recovered, in grace, on hold, paused, cancelled, expired); `SUBSCRIPTION_REVOKED` and `voidedPurchaseNotification` (subscriptions) remove access at once. Notifications for another package name are ignored. |
| SUB-13 | A notification triggers a fresh lookup of the subscription state from the store API; the notification payload itself is never trusted for state. |
| SUB-14 | A reconciliation job runs every 6 h and re-reads every `active`, `grace` and `on_hold` subscription from its store (App Store Server API, Play Developer API), so a missed notification is self-healed. A store outage skips that subscription until the next run. |

## Lifecycle

| Store state | Our status | Entitlement |
|---|---|---|
| Active | `active` | Granted until `expiresAt` |
| Will not renew (cancelled by user) | `active`, `autoRenew=false` | Granted until `expiresAt` |
| Billing retry, in grace period (Apple grace / Google grace) | `grace` | **Kept** for the grace length: Apple 16 days max, Google 7 days (configured in the consoles) |
| Billing retry after grace (Google "on hold") | `on_hold` | **Removed** |
| Expired | `expired` | Removed at `expiresAt` |
| Refunded / revoked | `refunded` | **Removed immediately**, as of the refund notification |
| Upgrade (Plus → Gold) | `active` (new), old `replaced` | Gold immediately; the store prorates |
| Downgrade (Gold → Plus) | `active`, takes effect at next renewal | Gold until then |

| Rule | Value |
|---|---|
| SUB-15 | Expiry is evaluated lazily at read time (`expiresAt < now` with no grace) and by a job every 15 min that first re-reads the subscription from the store (self-heals a missed renewal), then updates status and emits `subscriptions.started` / `subscriptions.ended` (a member's plan going from Free to paid, or back). Entitlements are cached for at most 5 minutes and never past their end; every change drops the cache. |
| SUB-16 | An in-app banner says "Payment issue — update your payment method" during `grace` and `on_hold`, with a link to the store's subscription page. |
| SUB-17 | A refund or revoke removes the entitlement within 5 minutes of the store notification (P7.4) but does not delete messages, matches or likes. |
| SUB-18 | A banned member's subscription is not refunded by us; the stores' policies apply. We do not cancel it (only the user or the store can). |

## When an entitlement ends

| Item | Behaviour |
|---|---|
| Likes | Back to the Free rolling window (DIS-30). Likes sent in the last 12 h still count; if that is already ≥ 50 the member can't like until the window frees up (`LIKE_LIMIT_REACHED`). |
| Super likes | Back to 1 per day; today's usage still counts. |
| Rewind | Disabled. |
| Hide age / distance | The stored flags stop applying; age and distance show again (DIS-87). They are not cleared and apply again on re-subscribe. |
| Boosts | No new monthly Boosts; a running Boost finishes (DIS-102). |
| Incognito | The stored flag stops applying; the member shows in Discover again (DIS-93). It is not cleared and applies again on re-subscribe. |
| Passport | Cleared on `subscriptions.ended`: the member is back at their real location for themselves and for others (DIS-115). Recent places are kept. |
| Who liked me | Gold-only views revert to the count and blurred photos. Likes received while Gold remain in the list and are visible again if they re-subscribe. |
| Matches, chats, profile | Unchanged. Nothing is deleted. |

## Mobile

| Rule | Value |
|---|---|
| SUB-19 | Purchases use `expo-iap` (dev build, not Expo Go). The paywall is the `/paywall` modal with Plus / Gold / Platinum tabs, the periods of the catalog with localised store prices (best value = longest period), restore, Terms / Privacy links and the stores' auto-renew disclosure. Entry points: like limit, super-like limit, rewind, likes-you grid, hide age / distance switches (DIS-89), incognito switch (DIS-94), Boost button with none left (DIS-106), Passport chip (DIS-116), Top Picks locked tiles (DIS-133), Settings → Subscription. |
| SUB-20 | iOS sets `appAccountToken` and Android `obfuscatedAccountId` to the member id. A listener for the whole signed-in session sends every purchase (new, pending-then-purchased, or replayed on start) to `verifyAppStorePurchase` / `verifyPlayPurchase` and finishes it only after the server confirms. Cancel is silent, pending shows an info note, `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT` is explained. After success the paywall closes and the screens below refetch `mySubscription`, `swipeLimits` and `likesYou` on focus. |
| SUB-21 | Settings → Subscription shows plan, renew / end date, store (only when a store bills the plan: none for promo or referral plans), a payment-issue note during `grace`, "Upgrade" when no store manages the plan (opens the paywall on the next tier up: Plus from Free, Gold from Plus, Platinum from Gold; hidden on Platinum), "Manage subscription" (the API `managementUrl`, else the store's subscriptions page) and "Restore purchases" (`restorePurchases` with the store's current transactions). Analytics: `paywall_viewed`, `purchase_started`, `purchase_failed`, `upsell_viewed`. |

## Web

The web app shows the member's tier, renewal/expiry date and a note "Manage your
subscription in the app or store you purchased from". No buy, upgrade or cancel
button in the MVP (⏳ Later).

## Free trial

Phase: 🔵 Post-MVP (NOL-82).

Trials are **store-managed introductory offers**; the API never starts one itself.

| Rule | Value |
|---|---|
| SUB-23 | App Store: an introductory offer of type free trial on the subscription group. Google Play: a base-plan offer tagged `trial`. Prices, length and who is eligible are set in App Store Connect / Play Console. |
| SUB-24 | The paywall asks the store whether the member is eligible (StoreKit intro-offer eligibility, Play offer availability) and shows "Try 7 days free" style copy with the store's own period and price only when eligible; otherwise the normal price. The server is not asked. |
| SUB-25 | The server records what the verified transaction says: `StoreTransaction.isTrial` is true when Apple's `offerType` is introductory with `offerDiscountType` FREE_TRIAL, or the Play line item's offer carries the tag `trial`. `offerType` stores `INTRODUCTORY`, `PROMOTIONAL` or `OFFER_CODE` (Apple 1, 2, 3; Play tag `promo`), else null. Both are refreshed on every purchase, notification and reconcile, so the end of the trial (first paid renewal) flips `isTrial` to false. A trial grants the plan's full entitlements until `expiresAt`. |
| SUB-26 | `mySubscription` returns `isTrial`; Settings → Subscription says "Free trial, ends on {date}" and the web plan status shows the same. A trial that is cancelled (`autoRenew=false`) simply ends at `expiresAt` (SUB-15). |

## Promo codes

Phase: 🔵 Post-MVP (NOL-82).

| Rule | Value |
|---|---|
| SUB-27 | **Store codes**: App Store offer codes are redeemed with the native sheet (`presentCodeRedemptionSheet`) from Settings → Subscription → "Redeem a code"; Play promo codes through the Play redeem link (`https://play.google.com/redeem?code=`, code optional) opened from the same row. The result reaches the server like any purchase: the purchase listener (SUB-20) and the store notifications (SUB-12); nothing store-specific is added server-side beyond `offerType` (SUB-25). |
| SUB-28 | **Server promo codes** grant a plan for a fixed time without a store purchase. A code has: `code` (A–Z and 0–9, 4–32 characters, case-insensitive, unique), `plan` (PLUS, GOLD or PLATINUM), `durationDays` (1–365), optional `maxRedemptions`, optional `expiresAt` (last day it can be redeemed) and an `active` switch. Admins with `app_config:write` manage them (`adminPromoCodes` → `{ promoCodes }`, `adminCreatePromoCode(input)` and `adminSetPromoCodeActive(input: { id, active })` → `{ promoCode }`); every change is audited. |
| SUB-29 | `redeemPromoCode(input: { code })` (→ `{ subscription }`) by a signed-in member creates an `Entitlement` with `source = PROMO`, starting now and ending `durationDays` later, and counts the redemption. Refusals: `PROMO_CODE_INVALID` (unknown, inactive, expired or used up: one answer so codes cannot be probed), `PROMO_CODE_ALREADY_REDEEMED` (a member redeems a code once). Failed attempts are limited to 10 per member per hour (`TOO_MANY_ATTEMPTS`). A promo entitlement stacks with a store one: the plan is the highest (SUB-4), the two never extend each other. |
| SUB-30 | A promo entitlement ends at its end date through the expiry sweep (SUB-15), emitting `subscriptions.ended` like any plan; nothing is billed, so there is nothing to restore or to refund. `mySubscription` shows it with `store = null` and `source = PROMO`; Settings says "Promo code, ends on {date}" and offers no "Manage subscription". |

## Invite rewards

Phase: 🔵 Post-MVP (NOL-82).

Never cash. The reward is free **Plus time** for the inviter.

| Rule | Value |
|---|---|
| SUB-31 | Every member has one personal invite code (8 characters, no look-alikes, created on first request) and link `{PUBLIC_WEB_URL}/invite/{code}`. `myInvite` returns the code, link, reward size, cap and progress. |
| SUB-32 | The invitee enters the code with `applyInviteCode(input: { code })`, which answers `{ invite }` (Settings → Invite friends, mobile and web), only while their account is younger than 7 days and no code is applied yet. Errors: `INVITE_CODE_INVALID`, `INVITE_ALREADY_APPLIED`, `INVITE_WINDOW_CLOSED`, `INVITE_SELF`, `INVITE_DEVICE_MATCH`. |
| SUB-33 | A referral is `PENDING` until the invitee has finished onboarding (`onboardingCompletedAt` set) **and** stayed `ACTIVE` (not banned, suspended, deleted or hidden by us) for 7 days after it. A job every hour then moves it to `REWARDED` (or `CAPPED` when the inviter is at the cap, or `REJECTED` when a check fails). Nothing is granted before that. |
| SUB-34 | Reward: 7 days of Plus per rewarded invite, as an `Entitlement` with `source = REFERRAL`. If the inviter already has a running referral entitlement it is extended by 7 days instead of adding a row; it stacks with a paid plan the same way as SUB-29. The inviter can earn at most 5 rewards in total (35 days); further qualified invites become `CAPPED` and the invitee is unaffected. The invitee gets no reward, to keep the offer from being farmed with throwaway accounts. |
| SUB-35 | Abuse rules, checked when the code is applied and again when the reward is due: inviter and invitee are different members; they have never shared a device id between their sessions (`INVITE_DEVICE_MATCH` / `REJECTED`); the inviter's own account must still be active; each invitee can be referred once, ever. A banned or deleted invitee before the 7 days means `REJECTED`. Referrals and codes are removed with the account (ACC-61). |
| SUB-36 | Mobile: Settings → Invite friends (share sheet with the link, progress "2 of 5 rewards earned", enter a code). Web: `/app/invite` shows the same and the link with Copy; `/invite/{code}` is a public landing page that shows the code and sends the visitor to sign-in. |

## Platinum

Phase: 🔵 Post-MVP (NOL-83).

The top plan: everything in Gold plus the perks below. It is sold as three more
auto-renewing products in the same subscription group (Products table), so SUB-4,
SUB-7..17 and the lifecycle apply unchanged; upgrades and downgrades between
Gold and Platinum are store plan changes (linked purchase, proration).

| Rule | Value |
|---|---|
| SUB-37 | `SubscriptionTier.PLATINUM` ranks above Gold (SUB-4). Entitlements are Gold's plus `PRIORITY_LIKES` and `SENT_LIKES`; quotas are likes unlimited, **10 super likes per day** (SUB-2) and **2 Boosts per month** (SUB-22). Promo codes may grant it (SUB-28). Referral rewards stay Plus (SUB-34). |
| SUB-38 | Principle 4 holds: no match, no messages. Nothing in Platinum lets a member message, or open a chat with, someone they have not matched with. "Message before matching" is **out** and stays out unless principle 4 changes. |
| SUB-39 | **Priority likes**: a like or super like sent while the sender is Platinum is stored with `priority = true` (set when the swipe is made, so it does not change if the plan lapses). In the receiver's likes-you (MAT-25..28) order is: super likes, then priority likes, then the rest; each group newest first. It affects order only, never what a free member sees (count and blurred tiles) and never who matches. |
| SUB-40 | **Sent likes**: `sentLikes` lists the members the Platinum member liked or super liked in the last 7 days who have not matched, passed on them, or been blocked, hidden or removed; newest first, paged. Without `SENT_LIKES` it fails with `ENTITLEMENT_REQUIRED`. A rewound like disappears from it. |
| SUB-41 | When Platinum ends the member is Gold or lower: stored priority flags stay on past likes but new likes get none, `sentLikes` is refused, and super likes and Boosts fall back to the lower plan's allowance (purchased balances stay, SUB-46). |

## Consumable packs

Phase: 🔵 Post-MVP (NOL-83).

One-off store consumables (App Store consumable, Google Play one-time product), sold to any member whatever the plan. They credit a per-member balance of Super Likes or Boosts.

| Product id | Kind | Quantity |
|---|---|---|
| `hf_super_likes_5` | Super likes | 5 |
| `hf_super_likes_15` | Super likes | 15 |
| `hf_super_likes_30` | Super likes | 30 |
| `hf_boosts_1` | Boosts | 1 |
| `hf_boosts_5` | Boosts | 5 |
| `hf_boosts_10` | Boosts | 10 |

| Rule | Value |
|---|---|
| SUB-42 | Verification follows SUB-7: `verifyAppStoreConsumable(input: { signedTransaction })` and `verifyPlayConsumable(input: { productId, purchaseToken })`. Same checks (signature, catalog `UNKNOWN_PRODUCT`, `appAccountToken` / `obfuscatedExternalAccountId` = the member, `INVALID_PURCHASE` / `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT`); a pending Play purchase grants nothing yet. Both answer `{ balances }`, the member's balances as `myBalances` returns them. The app finishes (consumes) the purchase only after the server confirms. A purchase the app never finishes is replayed by the store on the next start and is credited once (SUB-43). |
| SUB-43 | Credits go to the balance ledger (`BalanceLedgerEntry` rows), an append-only list of signed entries per member and kind (`SUPER_LIKES`, `BOOSTS`). The balance is the sum of the entries. A purchase entry is unique per store transaction id (Apple `transactionId`, Google purchase token), so verifying the same purchase twice, concurrently or by replay, credits it once. Entry reasons: `PURCHASE` (+quantity), `SPEND` (−1), `RESTORE` (+1, a spend given back), `REFUND` (−quantity), `ADJUST` (reserved for support). |
| SUB-44 | **Spending order**: the plan allowance first (SUB-2 daily super likes, SUB-22 monthly Boosts), then the purchased balance. A member with the allowance left never loses a purchased one. A Super Like or Boost with neither left is `SUPER_LIKE_LIMIT_REACHED` / `NO_BOOSTS_LEFT` as before; the app then offers the pack sheet. Spending locks the member's balance row, so two taps cannot spend one credit twice. |
| SUB-45 | A swipe remembers where its super like came from (`PLAN` or `PACK`). Rewinding (DIS-54) or a failed insert gives back to the same source: `PACK` writes a `RESTORE` entry. A Boost bought from a pack is stored with `source = PACK` and is not given back when it ends. |
| SUB-46 | **Refunds**: Apple `REFUND` / `REVOKE` notifications for a consumable transaction (SUB-12) and Google `voidedPurchaseNotification` with `productType` 2 write a `REFUND` entry of −quantity, unique per transaction, so a repeated notification debits once. The balance may go below zero if the credits were already spent; spending needs a balance above zero, and the next purchase pays the debt back first. Spent Super Likes and Boosts stay spent; nothing is deleted. Purchased balances never expire and survive a plan change. |
| SUB-47 | The client can never write the ledger; only a verified purchase, a store notification, a spend and a rewind can. Entries are removed with the account (ACC-61). |

Mobile: the paywall has a Platinum tab (SUB-19) and a "Get more" sheet (`/store`) with Super Like and Boost packs at localised store prices, opened from the super-like limit, the Boost button with none left and Settings → Subscription. The purchase listener (SUB-20) routes a consumable product id to the consumable mutations and finishes it as a consumable. The swipe screen shows the purchased super-like count next to the daily one. Web: the plan status shows the balances and "Buy packs in the app"; no buy button.

Admin: **Promo codes** page in the admin console (permission `app_config:write`): list with redeemed / max, status and expiry, create form (SUB-28), activate / deactivate.

Acceptance (NOL-83):

10. A verified Platinum purchase gives 10 super likes a day, 2 Boosts a month and `sentLikes`; Gold gets `ENTITLEMENT_REQUIRED` on it.
11. A Platinum member's like shows before a normal like in the receiver's likes-you, after any super like.
12. A verified pack adds to the balance once however often it is verified; a refund takes it off once.
13. With the daily allowance used, a super like spends one purchased credit; rewinding it gives that credit back. With the monthly Boosts used, a Boost spends a purchased one.

## Acceptance

1. After a verified Plus purchase, `likes` are unlimited; a receipt already linked to another member returns `RECEIPT_IN_USE`.
2. A forged or unsigned notification is rejected with 401 and changes nothing.
3. A refund notification removes Gold within 5 minutes (P7.4); "who liked me" reverts to blurred.
4. Entering grace keeps Gold; leaving grace without payment removes it.
5. Expiry at `expiresAt` brings the free like limit back with no manual step.
6. A Free member can't call `rewind` (`ENTITLEMENT_REQUIRED`).
7. A verified transaction with a free-trial intro offer has `isTrial = true`; after the first paid renewal it is false.
8. Redeeming a valid promo code makes the member Plus until the code's duration is over; redeeming it twice gives `PROMO_CODE_ALREADY_REDEEMED`.
9. An invitee who finishes onboarding and stays active 7 days earns the inviter 7 days of Plus; the sixth reward is `CAPPED`; two accounts on one device never reward.
