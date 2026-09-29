---
title: Subscriptions
description: Free / Plus / Gold entitlements, App Store and Google Play in-app purchase, server verification and notifications, grace, expiry and refunds.
order: 24
---

# Subscriptions

Principle 7: real money goes through the app stores. The server verifies receipts
and grants entitlements; it never takes a card. Phase: 🟢 MVP.

## Entitlements

| Entitlement | Free | Plus | Gold |
|---|---|---|---|
| Likes per rolling 12 h | 50 | Unlimited | Unlimited |
| Super likes per day | 1 | 5 | 5 |
| Rewind last swipe | – | ✅ | ✅ |
| See who liked me and like back (MAT-27, MAT-28) | Count + blurred tiles | Count + blurred tiles | ✅ |
| Hide my age / distance (DIS-85..89, `HIDE_AGE_DISTANCE`) | – | ✅ | ✅ |
| Incognito: only people I liked see me (DIS-90..94, `INCOGNITO`) | – | ✅ | ✅ |
| Boost: shown first nearby for 30 min (DIS-100..107, `BOOSTS` quota) | – | 1 per month | 1 per month |
| Passport: swipe in another city (DIS-110..117, `PASSPORT`) | – | ✅ | ✅ |
| Priority in discovery | – | – | ⏳ Later |

| Rule | Value |
|---|---|
| SUB-1 | Free likes: 50 per rolling 12 h (DIS-30, DIS-31); Plus and Gold unlimited (DIS-33). The numbers live in app config; DIS owns the behaviour. |
| SUB-2 | Super likes per day: Free 1, Plus 5, Gold 5, reset at local midnight in the member's time zone (DIS-40, DIS-41). Unused ones do not carry over. |
| SUB-3 | Rewind is Plus and Gold only; limits and refusals are DIS-50 to DIS-55 (`ENTITLEMENT_REQUIRED`, `REWIND_NOT_ALLOWED`). |
| SUB-4 | Entitlements are computed server-side from the member's subscriptions: `tier` = highest active one (P7.3). Clients cache the result but the API enforces every paid feature. |
| SUB-22 | Boosts included with the plan: Free 0, Plus 1, Gold 1 per calendar month in the member's time zone (DIS-100), `TIER_QUOTAS[tier].BOOSTS`. They do not carry over; a lapsed plan grants none, and a Boost already running finishes. Boost packs (consumables) are NOL-83. |
| SUB-5 | Gold includes everything in Plus. Prices are configured in the store consoles, not in the API; the app shows localised prices from the store. |

## Products

| Product id | Tier | Period |
|---|---|---|
| `hf_plus_1m` | Plus | 1 month |
| `hf_plus_6m` | Plus | 6 months |
| `hf_gold_1m` | Gold | 1 month |
| `hf_gold_6m` | Gold | 6 months |
| `hf_plus_12m` | Plus | 12 months |
| `hf_gold_12m` | Gold | 12 months |

Same ids on App Store and Google Play. All are auto-renewing subscriptions in one
subscription group per store (so a member has at most one active plan per store).
Free trial and promo codes are ⏳ Later.

## Purchase and verification

| Rule | Value |
|---|---|
| SUB-6 | Purchase happens in the mobile app through the store's native sheet (via StoreKit 2 / Play Billing). The web app cannot buy ([Web](/specs/heart-flint/web)). |
| SUB-7 | After a purchase the app sends the receipt to the server: `verifyAppStorePurchase(signedTransaction)` for Apple, `verifyPlayPurchase(productId, purchaseToken)` for Google. Only products in the catalog are accepted (`UNKNOWN_PRODUCT`); a receipt without the member's `appAccountToken`, or one the store did not sign, is `INVALID_PURCHASE`. Apple: signed transaction (JWS) verified with the App Store Server API. Google: purchase token verified with the Play Developer API (`purchases.subscriptionsv2.get`); the token's product must equal `productId` and its `obfuscatedExternalAccountId` the member id, otherwise `INVALID_PURCHASE` / `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT`. The server **acknowledges** the Play purchase itself (`purchases.subscriptions.acknowledge`, within Play's 3-day window) once access is recorded, also when the purchase first arrives by RTDN; a failed acknowledge answers `STORE_UNAVAILABLE` so the app retries. The app finishes the transaction **only after** the server confirms. A `linkedPurchaseToken` (upgrade, downgrade, resubscribe) ends the old purchase's entitlement so one stays active. Pending purchases (slow payment methods) grant nothing until Play reports them active. |
| SUB-8 | The server stores the store's `originalTransactionId` / purchase token, unique per store. One store subscription belongs to exactly **one** member (P7.5): presenting a receipt bound to another member returns `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT` and grants nothing. |
| SUB-9 | A purchase is bound to the account by `appAccountToken` (Apple) / `obfuscatedAccountId` (Google), both set to a per-member UUID at purchase time. |
| SUB-10 | **Restore purchases** is in Settings: `restorePurchases(store, signedTransactions, purchaseTokens)` re-runs SUB-7 for each; transactions that fail or belong to another member are skipped, and it fails only if none could be restored. |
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
| SUB-15 | Expiry is evaluated lazily at read time (`expiresAt < now` with no grace) and by a job every 15 min that first re-reads the subscription from the store (self-heals a missed renewal), then updates status and emits `subscription.started` / `subscription.ended` (a member's plan going from Free to paid, or back). Entitlements are cached in Redis for at most 5 minutes and never past their end; every change drops the cache. |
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
| Passport | Cleared on `subscription.ended`: the member is back at their real location for themselves and for others (DIS-115). Recent places are kept. |
| Who liked me | Gold-only views revert to the count and blurred photos. Likes received while Gold remain in the list and are visible again if they re-subscribe. |
| Matches, chats, profile | Unchanged. Nothing is deleted. |

## Mobile

| Rule | Value |
|---|---|
| SUB-19 | Purchases use `expo-iap` (dev build, not Expo Go). The paywall is the `/paywall` modal with Plus / Gold tabs, the periods of the catalog with localised store prices (best value = longest period), restore, Terms / Privacy links and the stores' auto-renew disclosure. Entry points: like limit, super-like limit, rewind, likes-you grid, hide age / distance switches (DIS-89), incognito switch (DIS-94), Boost button with none left (DIS-106), Passport chip (DIS-116), Settings → Subscription. |
| SUB-20 | iOS sets `appAccountToken` and Android `obfuscatedAccountId` to the member id. A listener for the whole signed-in session sends every purchase (new, pending-then-purchased, or replayed on start) to `verifyAppStorePurchase` / `verifyPlayPurchase` and finishes it only after the server confirms. Cancel is silent, pending shows an info note, `PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT` is explained. After success the paywall closes and the screens below refetch `mySubscription`, `swipeLimits` and `likesYou` on focus. |
| SUB-21 | Settings → Subscription shows plan, renew / end date, store, a payment-issue note during `grace`, "Manage subscription" (the API `managementUrl`, else the store's subscriptions page) and "Restore purchases" (`restorePurchases` with the store's current transactions). Analytics: `paywall_viewed`, `purchase_started`, `purchase_failed`, `upsell_viewed`. |

## Web

The web app shows the member's tier, renewal/expiry date and a note "Manage your
subscription in the app or store you purchased from". No buy, upgrade or cancel
button in the MVP (⏳ Later).

## Acceptance

1. After a verified Plus purchase, `likes` are unlimited; a receipt already linked to another member returns `RECEIPT_IN_USE`.
2. A forged or unsigned notification is rejected with 401 and changes nothing.
3. A refund notification removes Gold within 5 minutes (P7.4); "who liked me" reverts to blurred.
4. Entering grace keeps Gold; leaving grace without payment removes it.
5. Expiry at `expiresAt` brings the free like limit back with no manual step.
6. A Free member can't call `rewind` (`ENTITLEMENT_REQUIRED`).
