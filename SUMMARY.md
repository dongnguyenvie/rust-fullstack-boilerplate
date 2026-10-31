# Boilerplate

A Go + TypeScript boilerplate (API, web, admin, mobile) with auth, realtime, files, notifications, admin console and demo modules (chats, photos, safety, moderation, store subscriptions); being stripped from Heart Flint: BP-1. The full rewrite of this file is BP-1.22.

This file says **what we are building** and **how we work**. Detailed business
logic lives in the spec (see [Spec](#spec)); tickets live in Linear. It sits at the
root of the monorepo; paths below are relative to it.

| | |
|---|---|
| Linear | [go-ts-boilerplate](https://linear.app/nolan-wp/project/go-ts-boilerplate-d035574c218a/overview) (team `NOL`) |
| Spec | `apps/specs/specs/boilerplate/` (browse with `pnpm --filter @repo/specs dev` → http://127.0.0.1:3002) |
| API | `apps/api/` — Go REST (Gin + huma, OpenAPI 3.1) + GORM + Postgres + goose |
| Web | `apps/web/` — Nuxt + shadcn-vue + Tailwind: the web version of the app (swipe included), public legal pages, admin console |
| Mobile | `apps/mobile/` — Expo + Expo Router + NativeWind + React Native Reusables, UI modelled on [stevenpersia/tinder-expo](https://github.com/stevenpersia/tinder-expo) |
| References | [stevenpersia/tinder-expo](https://github.com/stevenpersia/tinder-expo) (UI reference, read-only), `mockups/boilerplate-redesign.html` (visual design) |

## Product

### In one sentence

Members build a profile with photos, see suitable people nearby one card at a
time, swipe right to like or left to pass; when both swipe right a conversation
opens.

### Core loop

```
Sign up (18+) → Build profile (≥ 2 photos) → Discover (card deck)
      → Like / Pass / Super Like → Match (on mutual like)
      → Chat → (Unmatch / Block / Report when needed)
```

## Features

- 🟢 **MVP** — must ship in the first release.
- ✅ **Post-MVP** — after the MVP; specced and built, the link points at its spec section.
- ⏳ **Later** — after launch, not specced yet.

We build the whole MVP first, then the Later features. See [Decisions](#decisions).

### 1. Sign-in & sign-up

| Feature | Phase |
|---|---|
| Sign in with email + OTP | 🟢 **MVP** |
| Sign in with phone number + OTP (SMS) | ✅ Post-MVP ([accounts › Phone sign-in](apps/specs/specs/boilerplate/accounts.md#phone-sign-in)) |
| Sign in with Google and Apple | 🟢 **MVP** |
| Accept Terms of Service and Privacy Policy at sign-up (consent recorded) | 🟢 **MVP** |
| Onboarding: first name, birthday (under-18 blocked), gender, who to meet, at least 2 photos, location permission | 🟢 **MVP** |
| Sessions on several devices, sign out, sign out everywhere | 🟢 **MVP** |
| Change email / recover account via a linked Google or Apple identity | 🟢 **MVP** |
| Delete account in-app (required by the App Store) | 🟢 **MVP** |
| Download my personal data | ✅ Post-MVP ([accounts › Data export](apps/specs/specs/boilerplate/accounts.md#data-export)) |
| Sign in with Facebook | ✅ Post-MVP ([accounts › Facebook sign-in](apps/specs/specs/boilerplate/accounts.md#facebook-sign-in)) |

### 2. My profile

| Feature | Phase |
|---|---|
| Upload, reorder and delete photos (2–9) | 🟢 **MVP** |
| Edit bio, interests, job, school, height | 🟢 **MVP** |
| "Looking for": long-term, short-term, new friends, not sure yet | 🟢 **MVP** |
| Preview my profile the way others see it | 🟢 **MVP** |
| Discovery settings: max distance, age range, genders to show | 🟢 **MVP** |
| Pause my profile (hide from discovery, keep chats) | 🟢 **MVP** |
| Lifestyle fields: smoking, drinking, pets, zodiac, religion | ✅ Post-MVP ([profile › Lifestyle](apps/specs/specs/boilerplate/profile.md#lifestyle)) |
| Profile prompts (Q&A), video, Spotify link | ✅ Post-MVP ([profile › Prompts, video and connected accounts](apps/specs/specs/boilerplate/profile.md#prompts-video-and-connected-accounts)) |
| Instagram link | Not built: no consumer API (PRO-170) |
| Verified badge via selfie check | ✅ Post-MVP ([profile › Verified badge](apps/specs/specs/boilerplate/profile.md#verified-badge)) |

### 3. Discover (swipe screen)

| Feature | Phase |
|---|---|
| Deck of profile cards near me, matching both people's filters | 🟢 **MVP** |
| Like, Pass, Super Like — by swipe or by button | 🟢 **MVP** |
| Open a card's full profile | 🟢 **MVP** |
| Daily like limit for free members, with a countdown to reset | 🟢 **MVP** |
| Auto-widen filters when nobody is left | 🟢 **MVP** |
| Rewind the last swipe | 🟢 **MVP** (paid only) |
| "Recently active" indicator | ✅ Post-MVP ([discovery › Recently active](apps/specs/specs/boilerplate/discovery.md#recently-active)) |
| Hide my age / hide my distance (paid) | ✅ Post-MVP ([discovery › Hide age / distance](apps/specs/specs/boilerplate/discovery.md#hide-age--distance)) |
| Incognito: only people I liked can see me (paid) | ✅ Post-MVP ([discovery › Incognito](apps/specs/specs/boilerplate/discovery.md#incognito)) |
| Block contacts: hide me from people in my phone book | ✅ Post-MVP ([safety › Block contacts](apps/specs/specs/boilerplate/safety.md#block-contacts)) |
| Boost (my profile shown first for 30 minutes) | ✅ Post-MVP ([discovery › Boost](apps/specs/specs/boilerplate/discovery.md#boost)) |
| Passport (swipe in another city) | ✅ Post-MVP ([discovery › Passport](apps/specs/specs/boilerplate/discovery.md#passport)) |
| Top Picks, themed Explore | ✅ Post-MVP ([discovery › Top Picks, Explore](apps/specs/specs/boilerplate/discovery.md#top-picks)) |

### 4. Matches

| Feature | Phase |
|---|---|
| Mutual like creates a match, with an "It's a match" screen | 🟢 **MVP** |
| Match list (new matches, then conversations) | 🟢 **MVP** |
| "Likes you": free members see the count and blurred photos; Gold sees who and can like back | 🟢 **MVP** |
| Unmatch | 🟢 **MVP** |
| Expiring matches (Bumble-style) | ✅ Post-MVP ([matching › Expiring matches](apps/specs/specs/boilerplate/matching.md#expiring-matches)) |

### 5. Chat

| Feature | Phase |
|---|---|
| Realtime messaging with matched people only: text and photos | 🟢 **MVP** |
| Read receipts, typing indicator, unread counts | 🟢 **MVP** |
| Conversation list sorted by latest message | 🟢 **MVP** |
| Icebreakers / suggested first messages | ✅ Post-MVP ([chat › Icebreakers](apps/specs/specs/boilerplate/chat.md#icebreakers)) |
| "Are you sure?" prompt before sending an offensive message | ✅ Post-MVP ([chat › Are you sure?](apps/specs/specs/boilerplate/chat.md#are-you-sure)) |
| GIFs, voice notes, unsend message | ✅ Post-MVP ([chat › GIFs, Voice notes, Unsend](apps/specs/specs/boilerplate/chat.md#gifs)) |
| Video call (both members opt in per conversation) | ✅ Post-MVP ([chat › Video call](apps/specs/specs/boilerplate/chat.md#video-call)) |

### 6. Safety & moderation

| Feature | Phase |
|---|---|
| Block a user | 🟢 **MVP** |
| Report a user with a reason (also blocks them) | 🟢 **MVP** |
| Report from inside a chat, with the messages attached as evidence | 🟢 **MVP** |
| Report someone even after they unmatched me | 🟢 **MVP** |
| Photo moderation: automatic NSFW screening (e.g. AWS Rekognition) + moderator review | 🟢 **MVP** |
| Reject phone numbers / links / social handles in profile text | 🟢 **MVP** |
| Anti-spam / anti-bot: rate limits on likes and messages, flag accounts that like everyone | 🟢 **MVP** |
| Auto-hide accounts reported by several people until reviewed | 🟢 **MVP** |
| Ban list (a banned phone number cannot sign up again) | 🟢 **MVP** |
| Appeal a ban | ✅ Post-MVP ([moderation › Appeals](apps/specs/specs/boilerplate/moderation.md#appeals)) |
| Automated selfie verification | ✅ Post-MVP ([moderation › Selfie verification](apps/specs/specs/boilerplate/moderation.md#selfie-verification)) |

### 7. Notifications

| Feature | Phase |
|---|---|
| Push for new match, new message, Super Like received | 🟢 **MVP** |
| Tapping a push opens the exact chat or match (deep link) | 🟢 **MVP** |
| Turn each notification type on or off | 🟢 **MVP** |
| Marketing email | ✅ Post-MVP ([notifications › Marketing email](apps/specs/specs/boilerplate/notifications.md#marketing-email)) |

### 8. Monetisation

| Feature | Phase |
|---|---|
| Plus: unlimited likes, Rewind, more Super Likes (tiers and quotas: SUB-2) | 🟢 **MVP** |
| Gold: everything in Plus + see who liked me | 🟢 **MVP** |
| Purchases via App Store / Google Play (in-app purchase) | 🟢 **MVP** |
| Free trial, promo codes, invite-a-friend rewards | ✅ Post-MVP ([subscriptions › Free trial, Promo codes, Invite rewards](apps/specs/specs/boilerplate/subscriptions.md#free-trial)) |
| Platinum: everything in Gold + priority likes, sent likes, more Super Likes and Boosts | ✅ Post-MVP ([subscriptions › Platinum](apps/specs/specs/boilerplate/subscriptions.md#platinum)) |
| One-off Super Like / Boost packs | ✅ Post-MVP ([subscriptions › Consumable packs](apps/specs/specs/boilerplate/subscriptions.md#consumable-packs)) |

### 9. App & settings

| Feature | Phase |
|---|---|
| English and Vietnamese UI, default English (i18n built in from the start) | 🟢 **MVP** |
| Terms of Service, Privacy Policy and Community Guidelines pages in the app | 🟢 **MVP** |
| Contact support / send feedback | 🟢 **MVP** |
| Force update and maintenance mode (block outdated app versions) | 🟢 **MVP** |

### 10. Admin & operations

| Feature | Phase |
|---|---|
| Admin console: report and photo queues, suspend / ban / restore | 🟢 **MVP** |
| Find a user, view their details and moderation history | 🟢 **MVP** |
| Audit log of every moderator action | 🟢 **MVP** |
| Metrics dashboard: DAU, matches, messages, revenue | ✅ Post-MVP ([admin › Metrics dashboard](apps/specs/specs/boilerplate/admin.md#metrics-dashboard)) |

### 11. Engineering (not user-facing)

| Feature | Phase |
|---|---|
| Error tracking for app and API (Sentry) | 🟢 **MVP** |
| Product analytics for the funnel: sign-up → match → first message | 🟢 **MVP** |

### Decisions

1. **Paid plans are in the MVP** (Plus and Gold through in-app purchase). The whole
   MVP ships first, then the Later features.
2. **Email OTP** for the first release; phone + SMS OTP followed post-MVP.
3. **Admin console** lives in `apps/web` next to the web app and the legal pages.
4. **Market**: English and Vietnamese from day one, English by default.
5. **Auth0 is dropped.** The API verifies Google / Apple id tokens itself and issues
   its own JWT sessions; admins use email + password + TOTP.
6. **One monorepo** for API, web, mobile and spec.

## Business-logic principles

1. **18+ is a hard rule.** No account under 18; the birthday cannot be edited
   after confirmation.
2. **Block beats everything.** Blocked people never see each other again in
   discovery, matches or chat.
3. **Negative actions are never revealed.** Nobody learns they were passed,
   unmatched, blocked or reported.
4. **No match, no messages.** Every conversation comes from a match.
5. **A match needs a mutual like and is created exactly once**, even when both
   swipe at the same instant.
6. **Preferences match both ways.** A sees B only if B fits A's filters **and**
   A fits B's.
7. **Real money goes through the app stores.** Subscriptions use in-app purchase;
   the server only verifies receipts and grants entitlements.

The spec will expand each principle into concrete rules.

## Engineering

### API — Go + REST

A pnpm + turbo monorepo. The API keeps domain-agnostic infrastructure (`component/`: cache,
queue, pub/sub, realtime hub, mail, push, uploads, tracing; `common/`; `middleware/`) and one
module per dating domain (`module/<name>/`). It serves REST under `/v1` with an OpenAPI 3.1
contract and one WebSocket for realtime events; both clients generate their service layer from the
contract. The spec lists every module and what it owns
([Spec index](apps/specs/specs/boilerplate/_index.md)); the code map is
[`docs/api-architecture.md`](docs/api-architecture.md).

### Web — Nuxt + shadcn-vue

- The same app as mobile in the browser: swipe deck (drag + keyboard), matches,
  chat, profile. No in-app purchase on the web.
- Public pages: landing, Terms, Privacy, Community Guidelines, support.
- Admin console under `/admin`.

### Mobile — Expo + NativeWind

- Latest Expo SDK, Expo Router (tabs: Discover, Matches, Chat, Profile).
- NativeWind for Tailwind plus React Native Reusables (shadcn-style components);
  colours and layout taken from tinder-expo (purple `#7444C0`, rounded cards,
  round action buttons).
- REST to the API through a service layer generated from its OpenAPI contract, and one
  WebSocket for realtime events.
- tinder-expo is a **visual reference only**: it uses Expo 45, React Navigation 5
  and `StyleSheet`, with hard-coded demo data. We rebuild it on the new stack
  instead of copying code.

## How we work

1. **Spec first.** A feature has a spec in `apps/specs/specs/boilerplate/` before
   it is built. If the spec is wrong, fix the spec, then the code.
2. **Tickets in Linear.** Every ticket lives in project `go-ts-boilerplate`, carries a
   milestone and a label `api` / `web` / `app` / `spec`, and links to its spec section.
3. **Milestone order:** M0 Foundation → M1 Accounts & profile → M2 Discovery &
   matching → M3 Chat → M4 Safety & moderation → M5 Subscriptions → M6 Launch →
   M7 Post-MVP.
4. **Workers.** Four agents on four machines, coordinated with Orca orchestration,
   sync through one shared git remote (see `CLAUDE.md`). MVP phase: no tests, no build,
   typecheck only; test tickets come after the feature tickets.

## Spec

Lives in `apps/specs/specs/boilerplate/`, starting from `_index.md`.
