---
title: Engineering
description: Sentry error tracking for api, web and mobile, the analytics funnel events, the mobile API client, the API error contract, and API configuration.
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
| ENG-79 | **API background errors**: `CustomLogger.error` (the app logger behind every `new Logger(X.name)`) also sends the error to Sentry through `captureLoggedError`, tagged `source` = the logger context, keeping the stack when one is passed. Errors logged by `AllExceptionsFilter` / `ExceptionsHandler` are skipped because the request path already captured them with request context. So BullMQ processors (`@OnWorkerEvent('failed')` / `'error'`, with `error.stack`), `@Cron` jobs, `@OnEvent` listeners and provider adapters reach Sentry with no per-site call. |
| ENG-80 | Log levels: `logger.error` = an unexpected failure (reaches Sentry, ENG-79); `logger.warn` = an expected fail-open path (Redis or a provider down and the code carries on, a skipped optional step); an empty `catch {}` only where the fallback is the documented behaviour (cache miss, unparseable cursor, invalid token) and has a one-line comment or an obvious return. A `@Cron` job that fails logs `error` with the stack and retries on its next run. No `console.*` in `apps/api/src`. |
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
| `signed_up` | Account created after valid OTP/token and consent | server | `method` |
| `onboarding_step_completed` | Each onboarding step finished | client | `step` (`name`, `birthday`, `gender`, `interest`, `photos`, `location`) |
| `onboarding_completed` | Profile reaches the minimum (≥ 2 approved-or-pending photos, all required fields), on `users.onboarded` | server | `photo_count`, `seconds_since_sign_up` |
| `photo_approved` / `photo_rejected` | Screening result | server | `source` (`auto`, `moderator`) |
| `first_like` | A member's first like or super like ever | server | `kind` (`like`, `super_like`) |
| `swipe_made` | Every swipe (sampled: all on staging, 1 in 10 on production) | server | `action` |
| `match_created` | Match created (once per match), sent for both members | server | `is_super_like` |
| `first_message_sent` | The sender of a conversation's first message (the `first` flag of `chats.messageSent`) | server | `type` |
| `conversation_first_reply` | First reply in a conversation by the other member | server | `minutes_to_reply` |
| `push_opened` | Push tapped | client | `type` |
| `profile_reported` / `profile_blocked` | Report / block | server | `reason` / – |
| `subscription_started` | Free plan to a paid one (`subscriptions.started`) | server | `plan`, `product_id`, `store` |
| `subscription_ended` | Last paid plan ends (`subscriptions.ended`) | server | `plan`, `product_id`, `store` |
| `account_deleted` | Member deleted the account (`users.deleted`) | server | – |

| Rule | Value |
|---|---|
| ENG-14 | The `first_*` events fire **once per member** (guarded by a stored marker), never on retries. |
| ENG-15 | `match_created` fires once per match, matching the "exactly once" rule (principle 5). |
| ENG-16 | Events are enqueued (BullMQ) so a provider outage never blocks a request; failed sends retry 5 times, then drop. |
| ENG-40 | API code lives in `apps/api/src/modules/@core/observability/`; `src/instrument.ts` is the first import of `main.ts`. Env: `SENTRY_DSN` (empty disables), `SENTRY_ENVIRONMENT` (default `APP_ENV`), `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE` (default 0.1 in production, 1 elsewhere), `POSTHOG_KEY` (empty disables), `POSTHOG_HOST` (default EU cloud). |
| ENG-41 | API Sentry reporting: an Apollo plugin (resolver errors, tagged `operationName`), the global HTTP filter (5xx, which covers webhooks) and `@sentry/nestjs`'s own BullMQ processor instrumentation. A 4xx `HttpException` (business refusals such as `LIKE_LIMIT_REACHED`, `UNAUTHENTICATED`, `RATE_LIMITED`) is never sent. Events carry `user.id` and a `request_id` tag (`X-Request-Id`, taken from the request or generated) only; `beforeSend` removes headers, cookies, bodies, variables, query strings and breadcrumb data, and masks emails and tokens in messages. |
| ENG-42 | API PostHog: `posthog-node`, `distinctId` = member id, flushed on shutdown. Listeners map domain events (`auth.signedUp`, `users.onboarded`, `matches.created`, `chats.messageSent`, `subscriptions.started/ended`, `users.deleted`) to the events above. Sends go through the client's own background batching, which retries and never blocks a request (the BullMQ queue of ENG-16 is not used). Server events carry only the opaque member id and non-personal properties, so they are sent regardless of the client consent setting (ENG-11). |
| ENG-17 | Funnel conversion is reported in PostHog as: `sign_up_started → signed_up → onboarding_completed → first_like → match_created → first_message_sent`, with a 7-day window. |

## Mobile API client

| Rule | Value |
|---|---|
| ENG-20 | `apps/mobile` talks to the API only through urql (`src/lib/graphql/`): queries and mutations over HTTP at `EXPO_PUBLIC_API_URL` + `/graphql`, subscriptions over `graphql-ws` at the same path with `ws` / `wss`. |
| ENG-21 | Every HTTP request and the WebSocket `connectionParams.headers` carry `x-device-id` (ACC-33), `x-platform` (`ios` / `android`) and `x-app-version` (native app version). Signed-in calls add `Authorization: Bearer <access token>`. |
| ENG-22 | Token refresh follows ACC-40 / ACC-41. The WebSocket connects lazily on the first subscription while signed in, reconnects with the new token after a refresh, and closes on sign out. Sign-in and sign-out also start a fresh urql cache so no data of the previous member stays on screen. |
| ENG-23 | Types come from `@graphql-codegen` (`client-preset`) run against the schema the API writes (`apps/api/schema.gql`). Operations sit next to their feature in `src/features/**/*.graphql.ts`; output goes to `src/graphql/` and is committed. Regenerate with `pnpm --filter mobile codegen`. |

## Mobile observability

| Rule | Value |
|---|---|
| ENG-24 | Code lives in `apps/mobile/src/lib/observability/`. `initSentry()` runs at module load of `app/_layout.tsx`, which is exported through `Sentry.wrap`; `useObservability()` mounts once in the root layout. |
| ENG-25 | Sentry: `environment` from `EXPO_PUBLIC_APP_ENV` (default `development` in dev builds, `production` otherwise); `release` = `<bundle id>@<version>+<build>`, `dist` = build; Expo Router navigation via `expoRouterIntegration`; trace sample rate 10 % in production, 100 % elsewhere; replay off. `beforeSend` / `beforeBreadcrumb` replace `Authorization`, cookies, tokens, OTP codes, receipts, message text, request bodies and GraphQL `variables` with `[Filtered]`; user is `{ id }` only, set after sign-in and cleared at sign-out. |
| ENG-26 | Source maps: `metro.config.js` uses the Sentry serializer (Debug IDs) and the `@sentry/react-native/expo` plugin uploads maps during EAS builds when `SENTRY_AUTH_TOKEN` (EAS secret), `SENTRY_ORG` and `SENTRY_PROJECT=heart-flint-mobile` are set. Without them the build still succeeds and no maps are uploaded. Never run an upload from a dev machine. |
| ENG-27 | PostHog (`posthog-react-native`, host `EXPO_PUBLIC_POSTHOG_HOST`, default EU cloud): `identify(member id)` after sign-in, `reset()` on sign-out only (a signed-out cold start keeps the anonymous id so sign-up merges into it), `screen(path)` on each Expo Router path change (path only, no params). Opted out by default; `setAnalyticsConsent(true)` is called by the onboarding consent step and the Settings switch (ENG-11) and persisted in AsyncStorage. |
| ENG-28 | Client events are `AnalyticsEvent` in `packages/core`: `app_opened`, `sign_in_started` (`method`), `onboarding_step_viewed` (`step`), `push_permission_result` (`result`), `paywall_viewed` (`entry_point`), `purchase_started` (`product_id`), `purchase_failed` (`product_id`, `reason`), `upsell_viewed` (`entry_point`). `sign_in_started` replaces the funnel's client-side `sign_up_started` for mobile; call sites use `track()` from `@/lib/observability`. |
| ENG-29 | Env: `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`, `EXPO_PUBLIC_APP_ENV`. Unset DSN / key disables the tool. |

## Web observability

| Rule | Value |
|---|---|
| ENG-30 | Code lives in `apps/web/modules/analytics/`, `sentry.client.config.ts`, `sentry.server.config.ts` and `plugins/posthog.client.ts`. Sentry: `@sentry/nuxt` for client and server, project `heart-flint-web`, `environment` from `NUXT_PUBLIC_SITE_ENV` (`production`, `staging`, else `development`), `release` from `NUXT_PUBLIC_SENTRY_RELEASE` (git SHA), traces 10 % in production and 100 % elsewhere, replay off. `beforeSend` / `beforeBreadcrumb` replace `Authorization`, cookies, request bodies (which carry GraphQL `variables`) and query strings with `[Filtered]`; the user is `{ id }` only. |
| ENG-31 | Source maps: generated hidden for the client and uploaded then deleted from the output only when `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` are set (CI release step); never run from a dev machine. |
| ENG-32 | PostHog (`posthog-js`, host `NUXT_PUBLIC_POSTHOG_HOST`, default EU cloud): autocapture, session recording and automatic page views off; `$pageview` is sent on each route change; `identify(member id)` after sign-in, `reset()` on sign-out only. Every event carries `platform: web`, `app_version` and `locale`. Opted out by default (ENG-11); `setAnalyticsConsent(true)` is called by the consent step and the Settings switch and persisted in localStorage (`hf_analytics_consent`). |
| ENG-33 | `/admin/**` is excluded from analytics: no page views or events, and any event raised there is dropped. |
| ENG-34 | Web client events from `AnalyticsEvent` in `packages/core`: `sign_in_started` (`method`), `onboarding_step_viewed` (`step`), `deck_viewed`, `profile_opened` (`source`), `upsell_viewed` (`entry_point`), `support_submitted` (`category`). Call sites use `track()` from `~/modules/analytics/analytics`. |
| ENG-35 | Env: `NUXT_PUBLIC_SENTRY_DSN`, `NUXT_PUBLIC_SENTRY_RELEASE`, `NUXT_PUBLIC_POSTHOG_KEY`, `NUXT_PUBLIC_POSTHOG_HOST`. Unset DSN / key disables the tool. |

## Realtime (GraphQL subscriptions)

| Rule | Value |
|---|---|
| ENG-36 | The API serves subscriptions over `graphql-ws` at `/graphql` (`ws` / `wss`), on the Apollo driver. Events cross API instances through Redis pub/sub (`graphql-redis-subscriptions`, `PubSubService` in `@core/graphql`). A publish that fails is logged and never fails the request that caused it. |
| ENG-37 | Auth: the client sends the access token in `connectionParams` (`headers.Authorization: Bearer <token>`, or `Authorization` / `accessToken`). A socket without one is refused at connect. Each subscription then runs the same `MemberGuard` as a query (token, live session, accepted consent), so a revoked session cannot subscribe. |
| ENG-38 | Every payload carries `recipientId`; `forRecipient()` is the shared `@Subscription` filter that delivers it only to that signed-in member. Chats reuses both for its own topics. |
| ENG-39 | Topics so far: `matches:created` (payload: the "It's a match" object, to the member who liked first) and `matches:removed` (payload: `matchId` only, to both members; no reason, no actor). |

## Mobile app icon and splash

The brand mark is the white heart with a flint spark cut out (same as the web favicon) on
purple `#7444C0`. The SVG sources live in `apps/mobile/assets/brand/`; `pnpm --filter mobile
brand:assets` renders the 1024 px PNGs in `assets/images/` that `app.json` uses: `icon`
(full bleed, no alpha, a light diagonal gradient), the Android adaptive icon (white mark inside
the 66 % safe zone on `#7444C0`, also used as the monochrome icon) and the splash (white mark,
160 pt wide, on `#7444C0`, through the `expo-splash-screen` plugin). Changing them needs a new
native build.

## Dev object storage

| ID | Rule |
|---|---|
| ENG-43 | Dev environments store every object (photos, videos, voice notes, chat media, report evidence, data exports, demo seed photos) in the shared MinIO at `https://s3.example.com`, bucket `heart-flint-photos`, path-style, region `us-east-1`. The bucket is private: no anonymous read, every read goes through a signed GET. Credentials live only in each machine's gitignored `apps/api/.env`. |
| ENG-44 | `S3_KEY_PREFIX` (e.g. `dev/alice/`, normalised to one trailing `/`) is prepended to every object key by `S3Service` (the only S3 client; presigned PUT and GET, HEAD, copy source and destination, delete, public URL) and by the demo seed. Stored keys (`files.key`, `photos.storage_key`…) stay unprefixed. Empty in production. |
| ENG-47 | No code outside `@core/s3` passes a stored key to an AWS SDK command. Services that need AWS to read an object (Rekognition) build the reference with `S3Service.s3ObjectRef(key, bucket)`, which applies `S3_KEY_PREFIX`. |
| ENG-48 | Logical object keys are built only by `storageKeys` in `@core/s3/storage-keys.ts` (`fileFolder`, `blur`, `heldRejection`, `evidenceFolder`, `dataExport`); `normalizeKeyPrefix` there is the one copy of the prefix rule (configuration and the demo seed import it). Derived objects sit under `derived/<userId>/…`. |
| ENG-49 | A derived object (the blurred 'Likes You' copy, `derived/<userId>/blur/<hash>.jpg`) is deleted with its photo (owner delete, rejected-photo purge) and by the account purge. |
| ENG-50 | The API hands presigned URLs only to clients; server-side reads and writes use `S3Service.getObjectBytes`, `getObjectStream`, `putObject`. |
| ENG-45 | The shared MinIO uses MinIO's server-level CORS, which reflects any `Origin` for preflight and actual PUT/GET, so browser uploads from `localhost:3001` need no bucket CORS rule. Native apps are not subject to CORS. |
| ENG-46 | The local MinIO in `docker-compose.dev.yml` is an opt-in `local-s3` profile (with its bucket-init job); the default `up` starts only Postgres, Redis and Mailpit. |

## API errors

| ID | Rule |
|---|---|
| ENG-51 | Every client-visible refusal is a `DomainError` (`@core/errors/domain-error.ts`) or a module subclass of it. The body is `{ statusCode, code, message: code, error: code, ...extra }`; clients read it as `extensions.originalError` and branch on `code`. `message` is never human text: the client turns `code` into EN / VI copy, and limits it needs for that copy (`max`, `maxBytes`, `retryAfterSeconds`…) travel as extras. Nest's built-in exceptions with a text body are not used for refusals. |
| ENG-52 | Every code lives in one registry, `ErrorCode` in `@repo/core` (`constants/error-code.constant.ts`), a const object whose keys equal its values, with a per-module group (`SwipeErrorCode`, `AdminErrorCode`…) listing what that module may throw. Clients import these rather than retyping strings. Generic codes are declared once and reused by every module (`NOT_FOUND`, `RATE_LIMITED`, `TOO_MANY_ATTEMPTS`, `TEMPORARILY_UNAVAILABLE`, `OPERATION_IN_PROGRESS`, `PERMISSION_REQUIRED`, `RESOURCE_VERSION_CONFLICT`, `ONBOARDING_REQUIRED`, `ENTITLEMENT_REQUIRED`, `LOCATION_REQUIRED`, `PROFILE_PAUSED`, `TEXT_CONTACT_INFO`…). A new domain-specific code is UPPER_SNAKE `<MODULE>_<REASON>` (`FILE_UNAVAILABLE`). Existing wire values stay unchanged because clients already map them. |
| ENG-53 | Each API module has one `<module>.errors.ts` holding a full `Record<Code, HttpStatus>` for its group and a thin `<Module>Error extends DomainError` subclass. There are no `*_ERRORS` maps in `<module>.constants.ts` and no inline code literals at throw sites. |
| ENG-54 | Rate-limit refusals, from `@PublicRateLimit`, `RateLimiterService` or a module, all carry `code: 'RATE_LIMITED'` (`TOO_MANY_ATTEMPTS` for SUB-29 code guessing) and `retryAfterSeconds` (the seconds left in the window, or the whole window when unknown), status 429. |
| ENG-55 | A missing staff permission or privilege returns `PERMISSION_REQUIRED` (status 403, so `extensions.code` stays `FORBIDDEN`). A concurrent call blocked by `@IdempotencyGuard` returns `OPERATION_IN_PROGRESS` (409). An admin write on a stale version returns `RESOURCE_VERSION_CONFLICT` (409) with `entity`, `expectedVersion`, `actualVersion` and `changedFields`. |
| ENG-56 | Uploads (`files`): wrong type or size → `FILE_INVALID` with `contentTypes` and `maxBytes`; the stored object is missing or differs from the declared size and type → `FILE_MISMATCH`; the upload is no longer pending or changed during confirmation → `FILE_UNAVAILABLE` (409, also from photo and video confirmation); deleting an attached file → `FILE_ATTACHED` (409); unknown or foreign file → `NOT_FOUND`. |
| ENG-57 | Out of scope for ENG-51: authentication failures (`UnauthorizedException`, read by clients as `extensions.code: UNAUTHENTICATED`), store and email webhooks (server-to-server), and infrastructure faults (5xx). |

## GraphQL naming and pagination

Target convention for the whole schema (NOL-98). `pnpm check:dto` lists the operations that do not follow it yet; the per-module tickets bring the count to zero.

| ID | Rule |
|---|---|
| ENG-58 | A root operation `fooBar` takes no arguments or one argument `input: FooBarInput!`, and returns `FooBarOutput`. Names are verb-noun camelCase; subscriptions are `<noun><PastVerb>` (`messageAdded`). Exceptions: `appStatus` (the force-update gate old builds must reach) and `gqlHealth`. Input and output files are `dtos/<op-kebab>.input.ts` and `dtos/<op-kebab>.output.ts`. |
| ENG-59 | `Output` is reserved for root payloads. Entity and value types use the plain noun (`Match`, `Photo`, `PromoCode`, `Swipe`). In API code a class whose noun collides with a Prisma type is named `<Noun>Model` and keeps the plain GraphQL name (`@ObjectType('Match') class MatchModel`). Shared types are named for the concept, not one variant: `OtpChallenge` (email and phone), `ContactChangeRequest`, `ChatMediaUpload`, `MediaUpload`. |
| ENG-60 | A payload wraps its result in named fields: `SendMessageOutput { message }`, `UpdateProfileOutput { profile }`, a boolean result is `{ ok: Boolean! }` (or a domain word such as `blocked`). An operation that already returns named fields (`SwipeResult`, `LikesYouOutput`) is only renamed. No generic `{ data }` wrapper for single items. There are no `@deprecated` aliases while the app is in development: an old name is removed, and clients move in the same change. |
| ENG-61 | A paged operation is `<Op>Input { first, after, ...filters }` and `<Op>Output { data: [T!]!, pageInfo: PageInfo!, ...extras }`; paging arguments never sit in a nested `filter`. There is one `PageInfo` (`@shared/dtos/cursor-output.factory.ts`). Services fetch `first + 1` rows and build the page with `paginate()` from `@shared/pagination/paginate.ts`; cursors are opaque, made by `encodeCursor` and read by `decodeCursor` (`@shared/pagination/cursor.ts`), which throws `INVALID_CURSOR` (a `DomainError`, ENG-51). A list that deliberately restarts on a malformed cursor uses `tryDecodeCursor`. An offset-based source (GIFs, moderator queues) encodes its offset in the cursor. |
| ENG-62 | Staff-only operations (only the admin console calls them) start with `admin`: `adminPhotoQueue`, `adminPublishLegalDocument`, `adminSetAccountRole`. Admin session operations (`adminSignIn`, `adminRefresh`, ...) are public and already prefixed. |
| ENG-63 | `me` is the viewer root. `my*` is used when a public or other-user counterpart exists or could exist (`myProfile` vs `profile`); a viewer-scoped query with no such counterpart keeps the plain noun (`notificationPreferences`, `swipeLimits`). |
| ENG-64 | `update*` patches an object (`updateProfile`, `updateDiscoverySettings`); `set*` sets one value or toggle (`setTyping`, `setPromoCodeActive`). Paired verbs stay paired: `pauseProfile` / `resumeProfile`, `registerPushToken` / `unregisterPushToken`. Lists are plural nouns; `log` counts as a collective noun (`adminAuditLog`). |
| ENG-65 | Uploads follow `create<X>Upload` (returns a `MediaUpload { uploadId, uploadUrl, expiresAt }`) → client PUT → `confirm<X>Upload`. The existing flows (files, photos, videos, chat media without a confirm step, verification) converge on it later; do not invent a sixth shape. |
| ENG-66 | A GraphQL document sent by a client is always a codegen document, never a hand-written string, including the Nuxt session and admin-session routes (`modules/session/server/session.graphql`, `modules/admin/server/admin-session.graphql`, printed with `print()`) and the mobile refresh call (`RefreshSessionMutation`, printed in `lib/graphql/refresh.ts`). Typecheck then catches a rename that would otherwise sign everyone out. |

## API guards

| ID | Rule |
|---|---|
| ENG-67 | Two principals, typed once in `@core/auth/principals.ts`: `MemberPrincipal` (`id`, `sessionId`) on member routes and `StaffPrincipal` (the admin account, with `role`, `permissions`, `privileges`) on admin routes. A handler annotates `@CurrentUser()` with one of them (`MemberPrincipal \| undefined` behind `@OptionalMemberGuard()`); no inline `{ id: string }` and no local copies. |
| ENG-68 | All guards and guard decorators live in `@core/guards/`: `@MemberGuard()`, `@MemberGuardSkipConsent()`, `@OptionalMemberGuard()` (member `member-jwt` chain) and `@PoliciesGuard()` (admin `jwt` chain: `UnifiedAuthGuard` + `PermissionsGuard`). Resolvers use these decorators, never a raw `@UseGuards(...)`. There is no auth bypass flag. |
| ENG-69 | Member-facing ops use `@MemberGuard()` (or `@MemberGuardSkipConsent()` / `@OptionalMemberGuard()`); `@PoliciesGuard()` is for admin-console ops only. An admin token is refused on a member op and a member token on an admin op. |
| ENG-70 | Uploads: the generic `createPresignedUpload`, `confirmFileUpload`, `getFile` and `deleteFile` accept only an admin principal. Members upload through a feature's own member op that fixes the feature type: `createPhotoUpload` / `confirmPhotoUpload`, `createVideoUpload` / `confirmVideoUpload`, `createChatPhotoUpload`, `createChatVoiceUpload`, `createVerificationUpload` and `createSupportScreenshotUpload` / `confirmSupportScreenshotUpload` (APP-20b). |
| ENG-71 | Bare `@PoliciesGuard()` (any admin) is allowed only for self-service admin ops (`adminSignOut`, `adminMe`, `adminChangePassword`) and ops the spec opens to every admin (`moderationQueueCounts`, MOD-92; `releaseQueueItem` of one's own claim), or when the op's permission depends on an argument. That argument-dependent check (sanction type, queue item type, appeal overturn) calls `AdminAccessService.require(principal, key, operation)`, which writes `permission_denied` (ADM-6) and throws `PERMISSION_REQUIRED` exactly like `PermissionsGuard`; `SUPER_ADMIN` passes both. Handlers do not compare permission lists by hand. |
| ENG-72 | A resolver class serves one audience: member ops and admin ops sit in separate classes (`ModerationResolver` / `ModerationNoticesResolver`, `VerificationResolver` / `AdminVerificationResolver`, `SubscriptionsResolver` / `AdminSubscriptionsResolver`, `SupportResolver` / `AdminSupportResolver`). Guards stay on each method (a class-level guard plus a method-level one would run the chain twice); an op without a guard decorator is public and must be meant to be. |

## API configuration

| ID | Rule |
|---|---|
| ENG-73 | Every env var the API reads is mapped once in `@core/config/configuration.ts`, under a namespace (`secrets`, `mail`, `storage`, `chats`, `moderation`, `spotify`, `analytics`, `push`, `users`, `memberAuth`, `jwt`, `sms`…) or as a top-level camelCase key (`port`, `publicWebUrl`, `publicApiUrl`, `shutdownTimeoutMs`). Code reads only these keys through `ConfigService`: no `config.get('UPPER_SNAKE')` and no `process.env` outside `configuration.ts` and `instrument.ts` (Sentry loads before Nest). Defaults are written once, in `configuration.ts`; a key whose default is a module rule constant maps to `undefined` and the module applies its constant. |
| ENG-74 | Every env var is listed in `apps/api/.env.example` with a comment, and checked in `@core/config/env-validation.ts`: enums with `IsIn`, numbers and flags by pattern, and a var that a feature needs is required when that feature is switched on (`TWILIO_*` when `SMS_PROVIDER=twilio`, `LIVEKIT_API_*` when `LIVEKIT_URL` is set, `OFFENSIVE_TEXT_URL` when `OFFENSIVE_TEXT_PROVIDER=http`). Optional vars may be empty. |
| ENG-75 | Secrets live in the `secrets` namespace, one per purpose, never chained through another secret or the JWT key: `otp` (`AUTH_OTP_SECRET`, OTP hashes), `banList` (`BAN_LIST_SECRET`, the ban list and the underage block, which must hash alike), `contactBlockPepper` (`CONTACT_BLOCK_PEPPER`, versioned by `CONTACT_BLOCK_RULES.pepperVersion`), `marketingUnsubscribe` (`MARKETING_UNSUBSCRIBE_SECRET`). With `NODE_ENV=production` each of them and `APP_ENCRYPTION_KEY` is required and boot fails without it; elsewhere an unset secret gets a public `heart-flint-dev-<purpose>` value so a fresh clone boots. |
| ENG-76 | Env var names: durations end in their unit (`_S`, `_MS`, `_DAYS`); provider switches are `<FEATURE>_PROVIDER` (`stub` is dev only); cloud credentials are `<SERVICE>_ACCESS_KEY_ID`, `<SERVICE>_SECRET_ACCESS_KEY`, `<SERVICE>_REGION`; mail senders are `<CHANNEL>_MAIL_FROM` with `MAIL_FROM` the default sender; secrets and passwords end in `_SECRET`, `_PASSWORD`, `_TOKEN` or `_KEY` and carry no version; `APPLE_*` is Sign in with Apple and `APP_STORE_*` is in-app purchases. The rules head `.env.example`. |
| ENG-77 | A renamed var keeps its old name readable for one release, new name first: `JWT_EXPIRES_IN` → `JWT_EXPIRES_IN_S`, `SMTP_PASS` → `SMTP_PASSWORD`, `CONTACT_BLOCK_PEPPER_V1` → `CONTACT_BLOCK_PEPPER`, `VERIFICATION_MODE=auto` → `VERIFICATION_AUTO_APPROVE=true`. `BAN_LIST_SECRET` no longer falls back to `AUTH_OTP_SECRET`: an environment that already has ban-list entries sets it to the old OTP secret value. |
| ENG-78 | `PUBLIC_WEB_URL` is the web app origin for every link the API builds (invite links, emails, OAuth return); default `http://localhost:3001`, the Nuxt dev port. `PUBLIC_API_URL` is the API origin (List-Unsubscribe), default `http://localhost:<PORT>`. |

## API rate limits

| ID | Rule |
|---|---|
| ENG-81 | Every unauthenticated GraphQL operation that does work carries `@PublicRateLimit('<area>.<operation>')` (`@core/rate-limit/public-rate-limit.guard.ts`): a fixed window per operation per hashed client IP (`req.ip`, which honours `TRUST_PROXY_HOPS`), default `PUBLIC_RATE_LIMIT` = 10 per 10 minutes. Covered: member OTP request and verify, the three social sign-ins, `refreshSession`, admin sign-in, TOTP and `adminRefresh`, `submitBanAppeal` (window `MODERATION_RULES.appealRate*`), `unsubscribeMarketingEmail`. Session refresh uses `PUBLIC_REFRESH_RATE_LIMIT` = 100 per 10 minutes because many apps share one carrier NAT IP. A module's own per-subject caps (OTP per email, per number, per prefix) stay in the service on top of the guard. |
| ENG-82 | A per-member or per-subject quota goes through `RateLimiterService` only: `consume(key, limit, windowS)` for a limit, `hit` / `used` for a count of failures checked before the next attempt, `retryAfter` for the refusal. No raw Redis `INCR` + `EXPIRE` counters in modules. The service fails open with Redis down. Not quotas, so outside this rule: the swipe allowance (DIS daily likes, Lua), OTP challenge attempts (state of one challenge), push collapse counters (NTF-3) and the safety swipe-guard checkpoint. |
| ENG-83 | Every quota refusal carries `retryAfterSeconds` (ENG-54): the key's TTL, or the whole window when unknown; swipe slow-downs compute it from `resetsAt`. There is one guard (`PublicRateLimitGuard`); the old per-route `@RateLimit` / `RateLimitGuard` is removed. |

## Web i18n

Messages live in `apps/web/i18n/locales/{en,vi}.json` (web-shell "Language"). `pnpm check:i18n` (`scripts/check-web-i18n.mjs`) checks ENG-84, ENG-87 and ENG-88. Mobile keeps its own locale files under *Mobile i18n* below.

| ID | Rule |
|---|---|
| ENG-84 | `en.json` and `vi.json` carry the same key set, no value is empty, and every key is referenced from `apps/web` (a literal key, a parent path, or a `` `prefix.${x}` `` / `'prefix.' + x` builder). A key whose last use is removed is removed with it. |
| ENG-85 | The top-level namespace is the module folder in camelCase: `chat.*` for `modules/chat`, `profileCard.*` for `modules/profile-card`, `marketing.*` for the landing page, `admin.<feature>.*` for `modules/admin-<feature>` (`admin.queues.*`, `admin.campaigns.*`). A module's sub-areas nest under it (`profile.lookingFor`, `profile.pause`, `discover.topPicks`, `discover.explore`, `safety.moderationNotice`, `subscriptions.invite`); another module reuses them by full path (`profile.interests.<key>` on the profile card). A page title is `<module>.title` or `<module>.<screen>.title` (`matches.likesYou.title`, `admin.queues.report.detailTitle`); there is no page-scoped `pages.*` namespace. App-shell namespaces outside any module: `brand`, `common` (words shared by several modules, such as `common.retry`, `common.urlPlaceholder`), `errors` (shared error copy, ENG-96), `nav`, `footer`, `language`, `colorMode`, `pagination`, `loadError`, `errorPage`, `maintenance`. |
| ENG-86 | Structural segments are camelCase. A segment that mirrors a value from the API, the database or the analytics vocabulary is that value verbatim, in its own casing: `profile.lookingFor.LONG_TERM` (GraphQL enum), `admin.reasons.fake_profile` and `admin.queues.photoReasons.nudity` (stored reason keys), `discover.explore.themes.long_term` (`EXPLORE_THEMES` key in `packages/core`), `subscriptions.upsell.like_limit` (`upsell_viewed` `entry_point`). Error copy follows ENG-96 (`errors.NETWORK`, `chat.errors.MESSAGE_TOO_LONG`). Client-only identifiers are camelCase (the `open` tab next to `ACTIONED` / `DISMISSED` in `admin.queues.report.tabs`, which groups `OPEN` and `IN_REVIEW`). |
| ENG-87 | Plurals use the vue-i18n pipe form in one key (`"{count} day \| {count} days"`, rendered with `t(key, { count })`). Never i18next `_one` / `_other` suffixes: vue-i18n does not resolve them and shows the raw key. |
| ENG-88 | No bare UI text in `.vue` templates: text nodes and static `alt`, `placeholder`, `title`, `aria-label` and `label` attributes with letters go through `$t`, units and alt text included (`profile.units.cm`, `admin.queues.evidence.gifAlt`). Exempt: `components/ui` (shadcn primitives), the dev-only `/design-system` gallery (`pages/design-system.vue`, `components/design-system/`, fixture copy that 404s in production), single-character brand glyphs and HTML entities. ESLint does not parse `.vue` files yet, so the check lives in `check:i18n`, not in `vue/no-bare-strings-in-template`. |

## API runtime conventions

| ID | Rule |
|---|---|
| ENG-89 | **Which zone owns "today"**. A member quota or anything a member reads as "their day" uses the member's stored `users.time_zone`: daily likes and super likes (DIS-38..41), the monthly Boost allowance (DIS-100), the deck jitter day (DIS-10..12) and the super-like push cap per receiver (NTF-4). A global batch uses `PRODUCT_TIME_ZONE` (`Asia/Ho_Chi_Minh`, in `@repo/core` `lib/time.ts`; `TOP_PICKS.timeZone` and `METRICS_TIME_ZONE` are that constant): Top Picks (run time and pick-order seed, DIS-120) and admin metrics (ADM-40). "Today" is only ever `todayInTimeZone(zone, now)`; `toISOString().slice(0, 10)` is never used for a day. A stored zone goes through `safeZone()` (unknown → UTC) and input through `isTimeZone()`, both from `@repo/core`. SQL age filters keep the DB `CURRENT_DATE`. |
| ENG-90 | **Time helpers** come from `@repo/core` `lib/time.ts` only, under their own names: `MINUTE_MS`, `HOUR_MS`, `DAY_MS`, `addDays` (instant + n × 24 h), `addCalendarDays` / `calendarDaysBetween` / `calendarDateRange` (calendar dates), `dateOnlyToDate` / `dateOnlyFromDate` (Prisma DATE adapters). No module redeclares a duration constant or inlines `24 * 60 * 60 * 1000`; a rule constant is written as `n * HOUR_MS` / `n * DAY_MS`. There is no API-side re-export or renaming wrapper (the old `@shared/utils/date.util.ts` is gone). A calendar date crossing GraphQL is the `CalendarDate` scalar, never a `String` cut from `toISOString()` (admin user detail `birthday`, the data export). A function whose result depends on the clock takes `now: Date = new Date()` from its caller, so a cron run or an expiry sweep compares every row against one instant; mixing the JS clock and the DB `now()` in one comparison is avoided in new code. |
| ENG-91 | **Domain events and pub/sub topics**. A domain event (EventEmitter, in process) is `<module>.<pastTenseCamel>` with the module folder name (`matches.created`, `chats.messageSent`, `chats.callRinging`, `photos.videoUploaded`, `moderation.verificationDecided`); a GraphQL pub/sub topic (Redis, across instances) is `<module>:<topic>` (`matches:created`, `chats:typing`), so the two buses never share a string. Both are declared as `<X>_EVENTS` / `<X>_TOPICS` constants in `<module>.events.ts`, next to their payload interfaces, and re-exported by the module's `index.ts`; emitters and `@OnEvent` listeners use the constants, never a raw string. Event strings are internal (no client sees them), so a rename is free. A provider webhook payload (`EmailProviderEvent`, MKT-17) is not a domain event and lives in the module constants. |
| ENG-102 | **BullMQ layout**. One queue per domain module, named in `QUEUE_NAMES` (`@queue/core/job-names.ts`); its single worker is `@queue/<queue>/<queue>.processor.ts`, registered as a provider by the domain module that registers the queue. `JOB_NAMES` is always nested by queue (`JOB_NAMES.<queue>.<job>`), the value is `<queue>.<job-kebab>` and the key is the camelCase of `<job-kebab>` (`photoScreening: 'moderation.photo-screening'`). Payload types live in `@queue/core/job-payloads.ts`, which exports one union per queue (`UsersJob`, `ModerationJob`, …); a producer injects `Queue<XJob>` with that union and the processor takes `Job<XJob>`, never an untyped `Queue`. A custom job id is built with `jobId(JOB_NAMES.<queue>.<job>, ...entity)` and reads `<queue>:<job>:<entity>`: BullMQ refuses a custom id with a colon unless it has exactly these three parts, so the helper joins the entity parts with `-` and strips colons from them. The entity part is the dedupe key (a delayed job that must be replaceable carries its time, e.g. `matches:expire:<matchId>-<ms>`). |
| ENG-103 | **Recurring work**. Work that must run on a schedule in the domain's queue (a fan-out batch, anything that queues jobs or has a payload) is a BullMQ job scheduler on that queue: `queue.upsertJobScheduler(<id>, { pattern, tz }, { name: JOB_NAMES.<queue>.<job>, data })` at module init, handled by the queue's processor (metrics daily, Top Picks). A sweep that is a bounded, idempotent `UPDATE` / `DELETE` or a backstop for lost jobs may stay a `@nestjs/schedule` `@Cron`, under three conditions: it lives in a `*.cron.ts` file of its module (never on a service method; the service method it calls stays plain), it passes `CRON_OPTIONS` from `@queue/core` (zone pinned to `CRON_TIME_ZONE` = UTC, never the process `TZ`; `waitForCompletion`), and its body runs under a Redis lock, either `RedisService.runOnce(cronLockKey(<module>, <job>), CRON_LOCK_TTL_S.<minute\|hour\|day>, fn)` or a lock the called service takes itself (subscriptions `EXPIRY_SWEEP_LOCK`, `RECONCILE_LOCK`, `REFERRAL_LOCK`). `runOnce` leaves the lock to expire (TTL shorter than the interval, longer than a run), so only one instance runs each tick. The pattern is a `CronExpression` member or a named constant in the module constants (`SELFIE_PURGE_SCHEDULE`, `REFERRAL_SCHEDULE`), never a raw string at the decorator. Schedule times in the spec (e.g. MOD-67 "03:30") are UTC. |
| ENG-104 | **Enums**. An enum a client needs (web, mobile or `@repo/email` compares or renders its values) lives in `packages/core` and is registered once in `@shared/enums/register-graphql-enums.ts`. An api-only enum lives in its module's `<module>.constants.ts` (or the module's vocabulary file, e.g. `admin-audit-vocabulary.ts`) and is registered with `registerEnumType` right after its declaration, never in the central file. One value set has one definition: a second enum with the same members is merged into the first (`Locale` for legal documents and campaigns, `PhotoModerationStatus` for chat photos, `ModerationDecision` for photo and verification decisions, `ScreeningProviderName` for every screening provider). A field typed by an enum is `@Field(() => TheEnum)`, never `string` (`AdminAccount.status: AdminStatus`). When a merge would rename a published GraphQL enum, `registerEnumAlias(canonical, '<OldName>')` from `@shared/enums` keeps the old name (a copied object, since Nest maps one object to one name) until a DTO ticket renames it on purpose; a narrower enum that is a subset is a const object built from the canonical members (`MemberConsentSource`), so no cast is needed between them. Database enforcement (Prisma `enum` or a check constraint on the stored columns) waits for the baseline migration; until then the column is `String` and the TS enum is the only guard. |

## Spec lint

| ID | Rule |
|---|---|
| ENG-92 | `pnpm lint:spec` (`scripts/lint-spec.mjs`) checks the rule IDs of `apps/specs/specs/heart-flint/*.md`. It reads the prefixes from the spec map in `_index.md` and treats as a definition a table row whose first cell is the ID, or a legacy bold bullet `- **ACC-1**`; withdrawn stubs count as defined. |
| ENG-93 | It reports (1) duplicate definitions, the only failure (exit 1); (2) citations of undefined IDs in `apps/` and `packages/` code (`.ts`, `.tsx`, `.vue`, `.prisma`, `.graphql`, `.js`, `.mjs`, generated code skipped) and in spec text, expanding ranges such as `CHA-30..32`, with an allowlist for ID-shaped tokens that are not rules (SHA-256, AES-256, UTF-8, ISO-8601, FNV-1); (3) uncited IDs per prefix (`--verbose` lists them). (2) and (3) are advisory: an uncited rule may still be built. |
| ENG-94 | A worker whose ticket adds or edits spec rules runs `pnpm lint:spec` before `scripts/hf-sync.sh` and fixes any duplicate the way `_index.md` *Spec conventions* says (the earlier rule keeps the ID). It is not part of `typecheck:all`. |

## Client errors (web and mobile)

How `apps/web` and `apps/mobile` read an API refusal (ENG-51), turn it into EN / VI copy and report what they cannot handle.

| ID | Rule |
|---|---|
| ENG-95 | One reader per client, in the shared GraphQL layer, never inside a feature. Mobile: `readApiError(error: CombinedError): ApiError` in `src/lib/graphql/api-errors.ts`; `ApiError` is `{ code, ...extras }` (`attemptsLeft`, `retryAfterSeconds`, `until`, `purgeAt`, `field`, `rule`, `max`…); the global-error exchange in the same file shares its `originalError` lookup. Auth-only extras (`restoreToken`, `appealStatus`, `appealToken`, `reasonCategory`) live on `AuthError extends ApiError` in `features/auth`, and only screens that use those extras type against it. Web: `operationFailure(error: CombinedError): ApiFailure` (`{ code, extras }`) in `modules/graphql/graphql-errors.ts`; admin's transport (`admin-client.ts`) builds its error from the same reader. A transport failure is `NETWORK`; a response with no domain code takes `RATE_LIMITED` when `extensions.code` is `TOO_MANY_REQUESTS`, else `UNKNOWN` (web keeps the HTTP-level `extensions.code` first, ENG-51). |
| ENG-96 | Error copy is keyed by the code verbatim, UPPER_SNAKE, on both clients. Copy every feature shares (`NETWORK`, `RATE_LIMITED`, `TEMPORARILY_UNAVAILABLE`, `TOO_MANY_ATTEMPTS`, `PERMISSION_REQUIRED`, `OPERATION_IN_PROGRESS`, `NOT_FOUND`, the `FILE_*` codes…) lives once in the top-level `errors.*` namespace; a feature adds `<feature>.errors.<CODE>` only for codes it owns or when its copy differs. The fallback is `errors.unknown` (lowercase: it is not a code, ENG-86). Failures the client raises itself are codes too, in the same casing (`NETWORK`, `MIC_DENIED`, `RECORD_FAILED`); there are no camelCase outcome keys (`chat.errors.tooLong`) and no other fallback names (`generic`, `default`, `UNKNOWN`). |
| ENG-97 | One message helper per client resolves `<ns>.errors.<CODE>`, then `errors.<CODE>`, then `errors.unknown`, by key existence (no per-feature `KNOWN` allowlists, no `defaultValue`). It passes every extra through as a param and formats the known ones: `seconds` from `retryAfterSeconds`, `count` / `attemptsLeft` from `attemptsLeft`, `until` and `purgeAt` as locale dates. Mobile: `errorMessage(t, ns, error)` in `src/lib/graphql/error-message.ts`. Web: `useErrorMessage(ns)` in `modules/graphql/use-error-message.ts`, returning `(failure) => string`; admin uses it with `ns = 'admin'`. A feature keeps its own `errors.ts` only for logic beyond that lookup (profile's field split, chat's leave-on-`NOT_FOUND`). |
| ENG-98 | Mobile mutation hooks return `Result<T = void, E = ApiError>` from `src/lib/graphql` (`{ ok: true; value: T } \| { ok: false; error: E }`, built with `ok()` / `fail()`); no hook redeclares its own result type or returns `ApiError \| null` / `boolean` for an outcome. |
| ENG-99 | Hooks, composables and stores return a failure; the calling component decides whether to show it inline or as an alert / toast. Composables and stores never call `pushAlert`. On web `pushAlert` is used through Nuxt auto-import (`stores/*` is an imports dir), never imported explicitly. |
| ENG-100 | A failed load-more or background refresh is never dropped: the composable keeps the rows already on screen and exposes `loadMoreError` (load-more) or `refreshError` (a refetch over existing data); the list shows it with a retry. |
| ENG-101 | No silently swallowed errors. An unexpected failure goes through `reportError(error, context)` (mobile `@/lib/observability`, web `~/modules/analytics/report-error`), which sends it to Sentry when enabled and logs it in development. A failure that is expected and harmless (permission already revoked, player already unloaded, storage blocked) uses `.catch(ignoreError('<reason>'))` or an empty `catch {}` with a one-line comment; never `.catch(() => undefined \| null \| {} \| false)`. |

## Mobile UI kit and routes

How `apps/mobile` shows feedback, builds sheets, reuses UI and navigates. Behaviour of each screen lives in the feature specs.

| ID | Rule |
|---|---|
| ENG-105 | **Feedback.** A transient result, or an error not tied to one field, is a toast: `useToast().show(text)` from `src/components/toast.tsx`, one `ToastProvider` in `app/_layout.tsx`; screens never mount their own. A field error stays under its field, and a load failure that replaces the screen's content stays in place with `common.retry`. Every confirmation or short choice goes through `useDialog()` from `src/components/confirm-dialog.tsx` (one `DialogProvider` in the root layout): `confirm({ title, body, confirmLabel, destructive })` resolves `true` / `false`, `choose({ title, actions })` resolves the picked value or `null`; both render the AlertDialog primitive with `common.cancel`. `Alert.alert` is not used. The root toast sits under native modal screens (`paywall`, `store`), so those report inline. |
| ENG-106 | **Sheets.** A sheet that slides up over a dimmed backdrop is `BottomSheet` (`src/components/bottom-sheet.tsx`: `open`, `onClose`, `className` for the panel); no feature builds its own backdrop, grabber or safe-area padding. Full-height content that scrolls (full profile, report flow, prompt / Spotify editors, a liker's profile, the push prompt) is a `Modal` with `presentationStyle="pageSheet"`; a media viewer is a full-screen fade `Modal`. |
| ENG-107 | **Shared UI.** `src/components/ui/` holds the React Native Reusables primitives plus `Avatar` (`url`, `size`, `online`); `src/components/` holds app-wide composites (`toast`, `confirm-dialog`, `bottom-sheet`, `stack-root-back`). A feature reuses them rather than redeclaring one: a tappable list row is `SettingsRow` (`@/features/settings`, optional `icon`), a text field (multiline included) is `ui/input`. Exceptions: the chat composer and the GIF search are custom pill inputs. A primitive nothing imports is deleted. A layout helper private to one file gets a specific name (`FormSection`, `DetailSection`) so it never shadows an exported component such as `SettingsSection`. |
| ENG-108 | **Routes.** Every navigation target comes from `routes` in `src/lib/routes.ts`: a constant for a fixed path (`routes.settings`), a builder returning an `Href` for a path with params (`routes.chat(conversationId)`, `routes.paywall(entry, tier)`). No `router.push` / `replace` / `navigate`, `<Redirect href>` or `<Link href>` takes an inline path. Onboarding steps come from `stepRoute(step)` (`features/onboarding/steps.ts`). Paths never carry a group prefix (`/welcome`, not `/(auth)/welcome`): no two groups share a URL, so the prefix only hides the public path. URLs are a contract with deep links and push `url`s (`notifications/links.ts` `pathFromLink`, NTF-16..18, NTF-27): a route file is never moved in a way that changes its URL. |
| ENG-109 | **App tree.** A screen reached from a tab that keeps the tab bar lives under `app/(tabs)/<tab>/` (`profile/edit`, `profile/preview`, `profile/verification`, `profile/discovery`, `discover/passport`, `discover/explore/[theme]`, `matches/likes`, `matches/[matchId]`). A screen that hides the tab bar and has its own header is a root stack folder: `settings/`, `safety/`, `support/`, `legal/`. A modal is registered as its file in the root `Stack` of `app/_layout.tsx` with its presentation there: `chat/[conversationId]`, `call/[callId]`, `match/[matchId]` (the match celebration; singular because `/matches/:id` is the match detail), `paywall`, `store`. Folder names follow the URL and are frozen by it (`/chat` and `/matches` tab roots). |
| ENG-110 | **Layouts.** A folder has `_layout.tsx` only when it renders a header or a stack of several screens (`settings`, `safety`, `support`, `legal`, every tab); a folder holding a single headerless modal (`chat`, `call`, `match`) has none and is registered as `<folder>/[param]` in the root layout. The `(onboarding)` group's entry screen is `onboarding.tsx` (URL `/onboarding`), which redirects to the member's next step; `(auth)` has no entry screen because `app/index.tsx` routes to `/welcome` or `/consent`. |

## Mobile i18n

Messages live in `apps/mobile/src/features/i18n/locales/{en,vi}.ts`; `vi` is typed `Resources = typeof en`, so a key missing from either side fails typecheck. `pnpm --filter mobile lint:i18n` (`apps/mobile/scripts/check-i18n.mjs`) checks ENG-113.

| ID | Rule |
|---|---|
| ENG-111 | Namespaces and key style follow ENG-85 and ENG-86 with mobile folders: the top-level namespace is the `src/features/<folder>` in camelCase (`profileCard`, `appStatus`); sub-areas nest (`discover.topPicks`, `discover.explore`, `subscriptions.store`, `subscriptions.invite`, `profile.lifestyle`, `profile.interests`). App-shell namespaces: `common`, `tabs`, `errors` (ENG-96). Plurals use i18next suffixes (`_one` / `_other`, rendered with `t(key, { count })`), unlike web (ENG-87). |
| ENG-112 | Words shared by several features live once in `common.*` and features do not redefine them: `back`, `cancel`, `close`, `retry` ("Try again"), `notNow`, `openSettings`, `continue`, `done`. One label per action: retry is always "Try again", never "Retry". Product names come from keys too: plan names are `subscriptions.plans.<TIER>`. |
| ENG-113 | `lint:i18n` fails on: an EN / VI key set mismatch or an empty value; a literal key passed to `t()` that does not exist (a plural through its `_one` / `_other` forms; a template literal through the prefix before its first `${}`); an `errorMessage(t, ns)` namespace with no keys; bare UI text in a `.tsx` under `app/` or `src/`, meaning a JSX text node or a static `placeholder`, `title`, `label`, `aria-label` or `accessibilityLabel` with letters in it. `src/components/ui` and single characters are exempt. |
| ENG-114 | OS permission texts (iOS `NS*UsageDescription`, also passed to the Expo plugins' Android rationale) are written once, in `src/features/i18n/native/en.json` and `vi.json`, keyed by the InfoPlist name. `app.config.ts` fills each plugin's permission options from `en.json` and sets `locales: { en, vi }`, so iOS shows them in the device language. `app.json` carries no permission text. A change needs a new native build (`expo prebuild`). |

## Acceptance

1. Throwing in a resolver produces one Sentry event tagged with `operationName`; `RATE_LIMITED` produces none.
2. A Sentry event for a `sendMessage` failure contains no message text or token.
3. Sign-up through to first message fires `sign_up_started`, `sign_up_completed`, `onboarding_completed`, `first_like`, `match_created`, `first_message_sent` once each, in that order; repeating the actions fires no `first_*` event again.
4. With analytics consent off, no client events leave the device.
5. With no DSN set, the API starts normally.
6. Every throw site in `apps/api` that a client can reach produces `extensions.originalError.code` equal to its `message` and present in `ErrorCode`; a rate-limit refusal (guard or quota) carries `RATE_LIMITED` and `retryAfterSeconds`.
7. A member token calling `createPresignedUpload` gets `UNAUTHENTICATED`; the same member can upload a support screenshot with `createSupportScreenshotUpload` / `confirmSupportScreenshotUpload`.
8. A moderator without `user:ban` calling `moderateUser` with `BAN` gets `PERMISSION_REQUIRED` and a `permission_denied` audit row.
9. With `NODE_ENV=production` and `AUTH_OTP_SECRET`, `BAN_LIST_SECRET`, `CONTACT_BLOCK_PEPPER`, `MARKETING_UNSUBSCRIBE_SECRET` or `APP_ENCRYPTION_KEY` empty, the API refuses to boot and names the var.
10. `grep -rE "config\.get(<[^>]*>)?\('[A-Z_]+'" apps/api/src` finds nothing.
11. `pnpm check:i18n` passes: EN / VI parity, no unknown or unreferenced web key, no `_one` / `_other` key, no bare template text outside the exemptions.
12. A network failure in any web or mobile feature shows `errors.NETWORK`; a code with no copy shows `errors.unknown`; `grep -rE "catch\(\(\) => (undefined|null|\{\}|false)\)" apps/mobile/src apps/web/modules` finds nothing.
13. `pnpm --filter mobile lint:i18n` passes, `grep -rn "Alert.alert" apps/mobile/app apps/mobile/src` finds nothing, and `grep -rnE "router\.(push|replace|navigate)\('" apps/mobile/app apps/mobile/src` finds nothing.
