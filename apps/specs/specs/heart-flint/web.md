---
title: Web
description: The Heart Flint web app — swipe by drag and keyboard, matches, chat, profile — plus public legal pages and the admin console, and what the web does not do.
order: 27
---

# Web

`apps/web` (Nuxt + shadcn-vue + Tailwind). Phase: 🟢 MVP. Product rules are the same
as mobile; this file lists only what is different or web-specific.

## Areas

| Area | Routes | Audience |
|---|---|---|
| Public | `/`, `/terms`, `/privacy`, `/community-guidelines`, `/support`, `/vi/...` | Anyone, indexable |
| Member app | `/app/discover`, `/app/matches`, `/app/chats/:id`, `/app/likes`, `/app/profile`, `/app/settings` | Signed-in members |
| Admin | `/admin/**` ([Admin](/specs/heart-flint/admin)) | Admins |

## Parity with mobile

| Feature | Web |
|---|---|
| Sign-in (email OTP, Google, Apple) | ✅ same flows as mobile |
| Onboarding | ✅ including photo upload from files; location by browser permission (falls back to a typed city if denied) |
| Discover deck | ✅ |
| Matches, chat | ✅ same rules ([Chat](/specs/heart-flint/chat)) |
| Profile edit, discovery settings, pause | ✅ |
| Block, report, unmatch | ✅ |
| Settings: language, notification toggles, past matches (report), sessions, delete account | ✅ |
| Subscription | **Status only** |
| In-app purchase / restore purchases | ❌ |
| Push notifications | ❌ (⏳ Later; web uses live updates and in-tab badges) |

## Swipe by pointer and keyboard

| Rule | Value |
|---|---|
| WEB-1 | **Drag**: press and drag the top card; the card follows the pointer with rotation. Released beyond 30 % of card width (or velocity > 0.5 px/ms) → commit; right = Like, left = Pass. Otherwise the card springs back. Works with mouse and touch. |
| WEB-2 | **Buttons**: Pass ✕, Super Like ★, Like ♥ (and Rewind ↺ if entitled) below the deck; same actions as drag. |
| WEB-3 | **Keyboard**: `ArrowRight` = Like, `ArrowLeft` = Pass, `ArrowUp` = Super Like, `Enter` or `Space` = open full profile, `Escape` = close profile, `Z` = Rewind (paid), `ArrowLeft`/`ArrowRight` inside a profile = previous/next photo. |
| WEB-4 | Shortcuts work when no input or dialog has focus. A visible hint row shows the keys on viewports ≥ 1024 px. |
| WEB-5 | Shortcuts are ignored while a swipe animation is running (150–300 ms) so a double press can't swipe two cards. |
| WEB-6 | The deck is accessible: the top card is a labelled region; the buttons have text alternatives; `prefers-reduced-motion` replaces the fly-off with a fade. |
| WEB-7 | Rate limits, daily like limit and its countdown are identical to mobile ([Subscriptions](/specs/heart-flint/subscriptions#entitlements)); at the limit the buttons show the countdown. |
| WEB-8 | Layout: ≤ 767 px single column with bottom tabs (Discover, Matches, Chat, Profile); ≥ 768 px two panes (list left, content right). |

## Public pages

| Rule | Value |
|---|---|
| WEB-9 | Landing explains the product and links to the store badges and to "Continue on web". |
| WEB-10 | Legal pages render the current version from the API with version and date ([App settings](/specs/heart-flint/app-settings#legal-pages)); they are server-rendered for SEO and work with JS off. |
| WEB-11 | `/support` hosts the support form for signed-out users. |
| WEB-12 | Language: `en` default; `/vi/...` for Vietnamese; the member app takes the member's `locale`. |

## Sessions and limits

| Rule | Value |
|---|---|
| WEB-13 | The web session is one of the member's devices in "Sessions"; sign out ends it only. |
| WEB-14 | `/app/**` requires a session; unauthenticated visitors are redirected to sign-in and returned after. |
| WEB-15 | A web client below `minVersion.web` is told to refresh (hard reload) rather than shown a store link. |
| WEB-16 | The web never shows prices or store links for purchase except in the "Manage in the app" note of the subscription status. |

## What the web does not do (MVP)

- No in-app purchase, no web checkout, no upgrade or cancel button.
- No push notifications.
- No camera capture for verification (Later); photo upload from files only.
- No admin features on the member routes, and no member features on admin routes.

## Acceptance

1. In the web deck, dragging a card 40 % of its width to the right likes it; releasing at 10 % returns it.
2. `ArrowRight`, `ArrowLeft`, `ArrowUp` perform Like, Pass, Super Like; typing in the chat box does not trigger them.
3. A chat message sent on web appears on a mobile client in realtime and vice versa.
4. `/terms` is reachable without sign-in and shows its version.
5. The subscription screen shows tier and renewal date and has no purchase control.
