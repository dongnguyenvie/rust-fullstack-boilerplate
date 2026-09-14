---
title: Engineering
description: Sentry error tracking for api, web and mobile, the analytics funnel events, and the mobile API client.
order: 28
---

# Engineering

Not user-facing. Phase: 🟢 MVP.

## Error tracking (Sentry)

| Rule | Value |
|---|---|
| ENG-1 | One Sentry project per app: `heart-flint-api`, `heart-flint-web`, `heart-flint-mobile`. Environments: `development`, `staging`, `production`. Events are tagged with `release` (git SHA for api/web; app version + build for mobile). |
| ENG-2 | **API**: `@sentry/nestjs`; captures unhandled exceptions and GraphQL resolver errors with an `operationName` tag. Expected business errors (`RATE_LIMITED`, `NOT_FOUND`, validation, auth failures) are **not** sent. |
| ENG-3 | **Web**: `@sentry/nuxt` for client and server. **Mobile**: `@sentry/react-native` with source maps uploaded per release; native crashes are captured. |
| ENG-4 | User context is only the opaque member id; no email, name, birthday, location, message text, photos or tokens. `sendDefaultPii=false`. A `beforeSend` scrubs `Authorization`, cookies, OTP codes, receipts and request bodies for `sendMessage`. |
| ENG-5 | Trace sampling: 10 % production, 100 % elsewhere. Session replay is **off**. |
| ENG-6 | Source maps are uploaded in the release process and never served publicly. |
| ENG-7 | Alerts: new issue in production, and error rate > 2 % of requests over 5 min, notify the team channel. |
| ENG-8 | The DSNs are environment variables. If a DSN is unset, Sentry is disabled and the app runs normally. |

## Analytics

| Rule | Value |
|---|---|
| ENG-9 | Provider: PostHog (EU cloud). Events are sent from the **server** for business events (so they can't be forged or lost to ad-blockers) and from clients only for screen views and UI events. |
| ENG-10 | Identity: the opaque member id; anonymous id before sign-up, merged at sign-up. No email, name or free text in properties. |
| ENG-11 | Analytics honours a consent setting: off until the member accepts at onboarding ("Help improve the app") and switchable in Settings; with it off, no events are sent except the minimal server-side `sign_up_completed`-type counters needed to operate. |
| ENG-12 | Every event includes `platform` (`ios`, `android`, `web`), `app_version`, `locale`. |
| ENG-13 | Event names are snake_case, past tense, defined in `packages/core` as a constant list, so api, web and mobile can't drift. |

### Funnel events

Funnel: sign-up → profile → first like → match → first message.

| Event | When | Source | Properties |
|---|---|---|---|
| `sign_up_started` | First sign-in screen submit (email requested, or Google/Apple tapped) | client | `method` |
| `sign_up_completed` | Account created after valid OTP/token and consent | server | `method` |
| `onboarding_step_completed` | Each onboarding step finished | client | `step` (`name`, `birthday`, `gender`, `interest`, `photos`, `location`) |
| `onboarding_completed` | Profile reaches the minimum (≥ 2 approved-or-pending photos, all required fields) | server | `photo_count`, `seconds_since_sign_up` |
| `photo_approved` / `photo_rejected` | Screening result | server | `source` (`auto`, `moderator`) |
| `first_like` | A member's first like or super like ever | server | `kind` (`like`, `super_like`) |
| `swipe_made` | Every swipe (sampled: all on staging, 1 in 10 on production) | server | `action` |
| `match_created` | Match created (once per match) | server | `seconds_since_first_like` |
| `first_message_sent` | A member's first message ever | server | `type` |
| `conversation_first_reply` | First reply in a conversation by the other member | server | `minutes_to_reply` |
| `push_opened` | Push tapped | client | `type` |
| `profile_reported` / `profile_blocked` | Report / block | server | `reason` / – |
| `subscription_started` | First verified purchase of a product | server | `product_id`, `tier`, `store` |
| `subscription_ended` | Entitlement ends | server | `reason` (`expired`, `refunded`, `on_hold`) |

| Rule | Value |
|---|---|
| ENG-14 | The `first_*` events fire **once per member** (guarded by a stored marker), never on retries. |
| ENG-15 | `match_created` fires once per match, matching the "exactly once" rule (principle 5). |
| ENG-16 | Events are enqueued (BullMQ) so a provider outage never blocks a request; failed sends retry 5 times, then drop. |
| ENG-17 | Funnel conversion is reported in PostHog as: `sign_up_started → onboarding_completed → first_like → match_created → first_message_sent`, with a 7-day window. |

## Mobile API client

| Rule | Value |
|---|---|
| ENG-20 | `apps/mobile` talks to the API only through urql (`src/lib/graphql/`): queries and mutations over HTTP at `EXPO_PUBLIC_API_URL` + `/graphql`, subscriptions over `graphql-ws` at the same path with `ws` / `wss`. |
| ENG-21 | Every HTTP request and the WebSocket `connectionParams.headers` carry `x-device-id` (ACC-33), `x-platform` (`ios` / `android`) and `x-app-version` (native app version). Signed-in calls add `Authorization: Bearer <access token>`. |
| ENG-22 | Token refresh follows ACC-40 / ACC-41. The WebSocket connects lazily on the first subscription while signed in, reconnects with the new token after a refresh, and closes on sign out. Sign-in and sign-out also start a fresh urql cache so no data of the previous member stays on screen. |
| ENG-23 | Types come from `@graphql-codegen` (`client-preset`) run against the schema the API writes (`apps/api/schema.gql`). Operations sit next to their feature in `src/features/**/*.graphql.ts`; output goes to `src/graphql/` and is committed. Regenerate with `pnpm --filter mobile codegen`. |

## Acceptance

1. Throwing in a resolver produces one Sentry event tagged with `operationName`; `RATE_LIMITED` produces none.
2. A Sentry event for a `sendMessage` failure contains no message text or token.
3. Sign-up through to first message fires `sign_up_started`, `sign_up_completed`, `onboarding_completed`, `first_like`, `match_created`, `first_message_sent` once each, in that order; repeating the actions fires no `first_*` event again.
4. With analytics consent off, no client events leave the device.
5. With no DSN set, the API starts normally.
