---
title: Web
description: The Boilerplate web app — swipe by drag and keyboard, matches, chat, profile — plus public legal pages and the admin console, and what the web does not do.
order: 27
prefixes: [WEB]
covers: 'Web app parity, swipe by drag and keyboard, public pages, sessions and tokens, every member screen on the web, what web does not do'
---

# Web

`apps/web` (Nuxt + shadcn-vue + Tailwind). Phase: 🟢 MVP. Product rules are the same
as mobile; this file lists only what is different or web-specific.

## Areas

| Area | Routes | Audience |
|---|---|---|
| Public | `/`, `/terms`, `/privacy`, `/community-guidelines`, `/support`, `/vi/...` | Anyone, indexable |
| Member app | `/app/discover`, `/app/matches`, `/app/chats`, `/app/chats/:id`, `/app/likes`, `/app/profile`, `/app/profile/preview`, `/app/settings` | Signed-in members |
| Admin | `/admin/**` ([Admin](/specs/boilerplate/admin)) | Admins |

## Parity with mobile

| Feature | Web |
|---|---|
| Sign-in (email OTP, Google, Apple) | ✅ same flows as mobile |
| Onboarding | ✅ including photo upload from files; location by browser permission (falls back to a typed city if denied) |
| Discover deck | ✅ |
| Matches, chat | ✅ same rules ([Chat](/specs/boilerplate/chat)) |
| Profile edit, discovery settings, pause | ✅ |
| Block, report, unmatch | ✅ |
| Settings: language, notification toggles, past matches (report), sessions, delete account | ✅ |
| Subscription | **Status only** |
| In-app purchase / restore purchases | ❌ |
| Push notifications | ❌ (⏳ Later; web uses live updates and in-tab badges) |

## Swipe by pointer and keyboard

| Rule | Value |
|---|---|
| WEB-1 | **Drag**: press and drag the top card (Pointer Events: mouse, touch, pen); the card follows the pointer with rotation and shows a LIKE / NOPE / SUPER LIKE stamp that fades in with the offset. Released beyond 30 % of card width (or velocity > 0.5 px/ms) → commit; right = Like, left = Pass; up beyond 30 % of card height (or an upward flick) = Super Like. Otherwise the card springs back. A drag never counts as a click on the photo halves. A spent allowance springs the card back and opens the limit dialog (WEB-7). |
| WEB-2 | **Buttons**: Rewind ↺ (gold), Pass ✕, Super Like ★ (with the super likes left), Like ♥, Boost ⚡ (violet) below the deck, round on the card surface; Pass and Like are the large ones (62px), the others 46px; same actions as drag. Boost opens the "Get it in the app" dialog (DIS-107). Rewind is always shown: for free members it opens a "get it in the app" dialog (filled by the subscriptions work); for paid members it is disabled while `canRewind` is false. The full profile has Pass, Super Like and Like too. |
| WEB-3 | **Keyboard**: `ArrowRight` = Like, `ArrowLeft` = Pass, `ArrowUp` = Super Like, `Enter` or `Space` = open full profile, `Escape` = close profile, `Backspace` or `Z` = Rewind, `ArrowLeft`/`ArrowRight` inside a profile = previous/next photo. |
| WEB-4 | Shortcuts work when no input or dialog has focus. A visible hint row shows the keys on viewports ≥ 1024 px. |
| WEB-5 | Shortcuts are ignored while a swipe animation is running (150–300 ms) so a double press can't swipe two cards. |
| WEB-6 | The deck is accessible: the top card is a labelled region; the buttons have text alternatives; `prefers-reduced-motion` replaces the fly-off with a fade. |
| WEB-7 | Rate limits, daily like limit and its countdown are identical to mobile ([Subscriptions](/specs/boilerplate/subscriptions#entitlements)); at the limit the buttons show the countdown. |
| WEB-7a | Swipes are optimistic: the card leaves at once and comes back on top if the API refuses (`LIKE_LIMIT_REACHED`, `SUPER_LIKE_LIMIT_REACHED` → limit dialog with a live `h:mm:ss` countdown; network or other errors → a toast). `ALREADY_SWIPED` and `NOT_FOUND` drop the card silently. When the countdown reaches zero the dialog closes and the limits are refetched. |
| WEB-7b | The next page is requested when ≤ 3 cards remain (DIS-12). The first photo of the next two cards is preloaded with `<link rel="preload" as="image">`; the top card's other photos and the next cards' first two photos through `Image`. |
| WEB-7c | Deck states: loading skeleton; load error with retry; `LOCATION_REQUIRED` → "Share my location" (browser geolocation, then `updateLocation` and reload); `paused` → link to settings; exhausted → "You've seen everyone nearby" with a link to discovery settings; widened → a note above the deck (DIS-22). A card with `superLikedYou` carries a "Super liked you" badge. A match from a swipe is handed to the page, which opens It's a match (WEB-49). |
| WEB-8 | Layout: ≤ 767 px single column with bottom tabs (Discover, Matches, Chat, Profile); ≥ 768 px two panes (list left, content right). |

## Public pages

| Rule | Value |
|---|---|
| WEB-9 | Landing explains the product and links to the store badges and to "Continue on web". |
| WEB-10 | Legal pages render the current version from the API with version and date ([App settings](/specs/boilerplate/app-settings#legal-pages)); they are server-rendered for SEO and work with JS off. |
| WEB-11 | `/support` hosts the support form for signed-out users. |
| WEB-12 | Language: `en` default; `/vi/...` for Vietnamese; the member app takes the member's `locale`. |
| WEB-12a | Public pages use `/` for English and `/vi/...` for Vietnamese (`/vi`, `/vi/terms`, …); `/app/**`, `/admin/**`, `/sign-in/**`, `/onboarding`, `/appeal` and `/maintenance` are never prefixed and follow the saved language (`hf_locale` cookie, then the member's `locale`). The header switcher moves between `/x` and `/vi/x`. |
| WEB-12b | SEO: each public page has a title, description, canonical, `hreflang` `en` / `vi` / `x-default` and Open Graph + Twitter tags (image `/og-image.png`, 1200×630). `/sitemap.xml` lists the five public pages in both languages; `/robots.txt` allows them, disallows `/app`, `/admin`, `/sign-in`, `/maintenance` and points to the sitemap. Anything but `NUXT_PUBLIC_SITE_ENV=production` disallows everything. |
| WEB-12c | Legal pages render the `legalDocument(type, locale)` Markdown to HTML on the server. The source is HTML-escaped first and only headings, paragraphs, lists, quotes, rules, bold, italic, code and http(s)/mailto/relative links come out. If the API fails the page answers 503 with a retry; an unpublished document answers 200 with a "not published yet" empty state and `noindex` (a 404 there broke the cached payload and hydration). The API seed (`pnpm --filter api seed`) publishes a placeholder v1 of each document in EN and VI when none exists, so local consent and links work. |
| WEB-12d | Landing: hero with store badges and "Use on the web" (`/sign-in`), how it works (swipe, match, chat), safety promise, footer with Terms, Privacy, Community Guidelines and Support. A badge shows "Coming soon" until `NUXT_PUBLIC_APP_STORE_URL` / `NUXT_PUBLIC_PLAY_STORE_URL` is set. |
| WEB-12e | `/support`: email (hidden when signed in), topic (`SAFETY`, `ACCOUNT`, `BILLING`, `BUG`, `FEEDBACK`, `OTHER`), message 10–2000 characters → `submitSupportRequest` with `platform: WEB` and the page language; signed in, the bearer token links the ticket to the member. Signed in, an optional screenshot (APP-20b): file input or an image pasted anywhere on the form, JPEG / PNG / WebP ≤ 5 MB checked in the browser, thumbnail with remove; on Send it is presigned (`createSupportScreenshotUpload`), PUT, confirmed (`confirmSupportScreenshotUpload`) and passed as `attachmentFileId` (`INVALID_ATTACHMENT` has its own message). Shows a success state, a rate-limit message on HTTP 429, and a static FAQ placeholder. |
| WEB-12f | Maintenance: before entering `/app/**` the client asks `appStatus(WEB)`; while `maintenance.enabled` it shows `/maintenance` (localised message, end time, re-check every 30 s, returns by itself). Public pages and `/admin/**` stay up; an unreachable API is not maintenance (APP-27). When maintenance is off the page leaves at once: to `from` (an `/app` path) when given, else `/app/discover` for a signed-in member, else the home page. |
| WEB-12g | Errors: an unknown URL answers 404 and every unhandled error shows the branded error page (`error.vue`) in the public layout: "Page not found" for 404, "Something went wrong" otherwise, the status code, and "Back to home"; `noindex`. |
| WEB-12h | Signed in, the public header shows "Open app" (`/app/discover`) instead of "Sign in", and `/appeal` without a pending ban or suspension says there is nothing to appeal with "Open app". Server-rendered parts that depend on the session (header button, the support form's email field) render the signed-out version until the page is mounted, so hydration matches. |
| WEB-12i | Every page that needs a session (`/app/**`, `/admin/**`, `/sign-in/**`, `/onboarding/**`, `/appeal`) is browser-only and unprefixed: `false` under `i18n.pages` in `nuxt.config.ts` and `ssr: false` by a glob route rule (`'/sign-in/**'`, `'/onboarding/**'`). `/vi/sign-in/consent`, `/vi/onboarding` and the like do not exist (404), so the member guard never sees a prefixed path. `i18n.pages` keys are the page file path without `.vue` (`'sign-in/index'`, `'admin/photos'`), never the route name. |
| WEB-12j | Page files: a folder only when the route has children (`[id]`, sub-pages, e.g. `app/matches/index.vue` + `app/matches/[id].vue`); otherwise a flat `x.vue` (`app/safety.vue`, `admin/legal.vue`). |

## Sessions and limits

| Rule | Value |
|---|---|
| WEB-13 | The web session is one of the member's devices in "Sessions"; sign out ends it only. |
| WEB-14 | `/app/**` requires a session; unauthenticated visitors are redirected to sign-in and returned after. |
| WEB-15 | A web client below `minVersion.web` is told to refresh (hard reload) rather than shown a store link. |
| WEB-16 | The web never shows prices or a checkout. It shows store badges (plain links on phones, plus a QR code per configured store from `md` up) only in the "get it in the app" upsell and the Free-plan card of the subscription screen. The Plus / Gold / Platinum cards stack and go side by side only when the panel is at least 42rem wide (container query), so dialogs always stack them. The "scan a code" line shows only next to a QR code; without configured store links the panel just says subscriptions are bought in the app. Plus lists Passport among its perks. |
| WEB-16a | **Subscription** `/app/settings/subscription` (linked from Settings): plan, status, renews/ends date, store it was bought in, a payment-issue note during `GRACE`, and the "manage in the App Store / Google Play" help text; Free members see what Plus and Gold unlock and the badges. `mySubscription` is refetched on window focus, so a purchase made in the app applies on its own. |
| WEB-16b | **Upsell dialog** (like limit, super-like limit, rewind, likes-you tiles): what Plus and Gold unlock, badges and QR codes; no prices. Opened from the limit dialog ("Get more in the app"), the rewind button and the likes-you tiles / Gold note. Each open tracks `upsell_viewed { entry_point: like_limit \| super_like_limit \| rewind \| likes_you }`. |

## Tokens and the API client

How the web holds the member session ([Accounts](/specs/boilerplate/accounts#sessions)).
Code: `apps/web/app/core/session`, `apps/web/app/core/api`, `apps/web/server/api/session`.

| Rule | Value |
|---|---|
| WEB-17 | The **refresh token** never reaches page JavaScript. Nuxt server routes `POST /api/session/sign-in`, `/refresh`, `/sign-out` call the API and keep it in the cookie `hf_refresh`: `httpOnly`, `SameSite=Lax`, `Secure` outside dev, `Path=/api/session`, max-age 30 days (ACC-31). They return `{ accessToken, expiresAt, userId, memberStatus, isNewUser, needsConsent }` from the API `AuthPayload` (ACC-90). |
| WEB-18 | The **access token** is held in memory only (Pinia `session` store, not persisted); never in `localStorage` or a readable cookie. A reload restores the session with one `POST /api/session/refresh` before any route middleware runs. |
| WEB-19 | **Device**: a random UUID per browser in `localStorage` (`hf_device_id`), sent as `x-device-id` with `x-platform: web` on every API call and with the realtime socket's auth (ENG-37). Sign-in sends `device = { deviceId, platform: WEB, deviceName }` and refresh sends `deviceId`, `deviceName` like "Chrome on macOS" (ACC-33, ACC-35). |
| WEB-20 | **Refresh** is single-flight per tab and serialised across tabs with a Web Lock (ACC-32). It runs when the access token is < 60 s from expiry before a request, and once after a request fails with `UNAUTHENTICATED` (that request is then retried once). A refresh rejected by the API (`UNAUTHENTICATED`, `SESSION_REVOKED`) clears the session and goes to `/sign-in?redirect=<current path>`; an unreachable API leaves the session alone. |
| WEB-21 | **Realtime** uses the one WebSocket to `/v1/realtime` (ENG-36), created in the browser only and only while signed in; the access token goes in its first message (ENG-37). After every refresh the socket reconnects with the new token and its listeners resume; sign-out closes it. |
| WEB-22 | Sign-out calls `/api/session/sign-out` with the access token; the cookie is cleared even if the API call fails, and the in-memory session is cleared last. |
| WEB-23 | `useSession()` exposes `status` (`loading` \| `signedOut` \| `signedIn`), `userId`, `signIn(method, input)` and `signOut()` for pages and route middleware. Sign-in errors carry the API domain code and extras from `extensions.originalError` (ACC-91), e.g. `OTP_INVALID` with `attemptsLeft`. |

**API operations the session routes call** ([ACC-90](/specs/boilerplate/accounts#api-contract-auth-module)):

| Route | API operation |
|---|---|
| sign-in, method `emailOtp` | `verifyEmailOtp(input)` — `{ challengeId, code, consent?, device }` |
| sign-in, method `google` | `signInWithGoogle(input)` — `{ idToken, consent?, device }` |
| sign-in, method `apple` | `signInWithApple(input)` — `{ identityToken, rawNonce, fullName?, consent?, device }` |
| refresh | `refreshSession(input)` — `{ refreshToken, deviceId }` |
| sign-out | `signOut`, session from the bearer access token (ACC-37) |

`requestEmailOtp` needs no session and is called through the generated API layer directly.

## Sign-in screens

Code: `apps/web/app/features/auth`, `apps/web/app/pages/sign-in`. Same rules as mobile
(ACC-120 to ACC-123); web specifics:

| Rule | Value |
|---|---|
| WEB-24 | `/sign-in` shows Google, Apple, then the email form, with the ACC-120 small print. Continuing is the acceptance: every sign-in sends `consent` from `legalDocumentVersions` (ACC-121). |
| WEB-25 | **Google**: Google Identity Services (`accounts.google.com/gsi/client`), Google's own rendered button in popup mode, client id `NUXT_PUBLIC_GOOGLE_CLIENT_ID` (the API's `GOOGLE_CLIENT_ID_WEB`); its `credential` is the id token for `signInWithGoogle`. |
| WEB-26 | **Apple**: Sign in with Apple JS (`appleid.auth.js`), popup mode, services id `NUXT_PUBLIC_APPLE_SERVICES_ID` and redirect URI `NUXT_PUBLIC_APPLE_REDIRECT_URI` (default: the site origin). A fresh 32-byte raw nonce per attempt; Apple gets its SHA-256 hex, the API the raw value. The name Apple returns on the first sign-in is sent as `fullName`. Closing the popup is not an error. |
| WEB-27 | A provider whose id is not configured is hidden; email always works. |
| WEB-28 | **Code**: shadcn-vue PinInput, 6 numeric slots with one-time-code autofill, submits on the 6th digit; errors and the resend countdown as ACC-122. "Use another email" goes back with the address kept. |
| WEB-29 | **Consent** (`/sign-in/consent`): Terms and Privacy checkboxes linking `/terms` and `/privacy` in a new tab; "Accept and continue" calls `acceptConsent` with the current versions; "Sign out" is offered. |
| WEB-30 | `ACCOUNT_PENDING_DELETION` keeps the `restoreToken` and `purgeAt` in memory and opens `/sign-in/restore`: the purge date, "Restore account" (calls `restoreAccount` through `/api/session/restore`, ACC-62, then routes like any sign-in) and "Not now" (back to `/sign-in`). Opening the page without a pending token goes to `/sign-in`; `RESTORE_UNAVAILABLE` says the account can no longer be restored. Apple sign-in also sends Apple's `authorizationCode` (ACC-17). |

## Photo upload

Code: `apps/web/app/features/photos` (`useMyPhotos()`, `PhotosPhotoGrid`), shared by
onboarding and the profile editor.

| Rule | Value |
|---|---|
| WEB-31 | Files come from the file picker (multiple) or a drop anywhere on the grid; only as many as there are free slots are taken (PRO-20), the rest is reported as `PHOTOS_MAX`. |
| WEB-32 | Each file is decoded with `createImageBitmap` (EXIF orientation applied) and re-encoded on a canvas as JPEG quality 0.85, longest side ≤ 1080 px, never upscaled and never below 320 px on the shortest side; the re-encode drops all metadata (PRO-21). A file the browser cannot decode (HEIC outside Safari) or with a shortest side < 320 px is refused before upload. |
| WEB-33 | Upload: `createPhotoUpload` → XHR `PUT` with `Content-Type: image/jpeg` and progress → `confirmPhotoUpload` with the resized width / height (PRO-28). Files go up one at a time, in the order picked. |
| WEB-34 | Reorder by dragging a tile onto another, or Alt + arrow keys on a focused tile; the full order goes to `reorderPhotos` and the grid rolls back on error. Delete reloads the list (positions compact, PRO-23). |

## Onboarding

Code: `apps/web/app/pages/onboarding/index.vue`, `apps/web/app/features/onboarding`. Same
steps and rules as mobile ([PRO-1 to PRO-9](/specs/boilerplate/profile)).

| Rule | Value |
|---|---|
| WEB-35 | One card, one step at a time, with a progress bar. On load the wizard reads `me.onboarding.nextStep` and opens that step (PRO-2). Back goes to earlier steps to edit them, skipping the birthday once confirmed (P1.3); saving an edited step moves to the step after it. |
| WEB-36 | Name, gender and who to meet are saved with `updateOnboarding`; the name is checked locally against PRO-3 first. Who to meet offers Women, Men, Nonbinary people and "Everyone" (all three). |
| WEB-37 | Birthday: a native date input. Continue shows "You're {age}. Your birthday can't be changed later." with Edit / Confirm, and only Confirm calls `confirmBirthday` (PRO-4). An age above 100 is refused locally. `UNDERAGE` replaces the wizard with a closing screen and signs the browser out (the API has already deleted the account). |
| WEB-38 | Photos: the photo grid (WEB-31 to WEB-34); Continue is enabled at 2 non-rejected photos with no upload in flight and rechecks `me`. |
| WEB-39 | Location: `navigator.geolocation.getCurrentPosition` (15 s timeout), sent with `updateLocation` and the browser's IANA time zone (PRO-12). Denied → how to allow location for the site in the browser, then retry; unavailable / timeout and unsupported browsers get their own message. There is no typed-city fallback: PRO-8 requires a granted location, and the API takes coordinates only. |
| WEB-40 | When `nextStep` is `DONE` the wizard calls `completeOnboarding`, sets the session's member status from the result and goes to the `redirect` path (WEB-14) or `/app/discover`. `ONBOARDING_INCOMPLETE` with `consentRequired` sends the member to `/sign-in/consent`. |

## Profile and settings

Code: `apps/web/app/pages/app/profile/**`, `apps/web/app/pages/app/settings/**`,
`apps/web/app/features/{profile,profile-card,settings}`. Same fields and rules as mobile
([Profile](/specs/boilerplate/profile), [Accounts](/specs/boilerplate/accounts)).

| Rule | Value |
|---|---|
| WEB-41 | `/app/profile`: two columns on viewports ≥ 1024 px (photo grid WEB-31 to WEB-34 on the left, fields on the right), one column below. A grid with fewer than 2 photos shows a warning; photo badges show moderation state. |
| WEB-42 | Fields: first name, bio with a live `n / 500` counter, up to 5 interests, looking for, job title, company, school, height (120–220 cm, empty clears it), gender and show-gender. Edits collect in a form; a Discard / Save bar appears once something changed and stays pinned above the phone tab bar (bottom of the viewport on desktop); Save calls `updateProfile`, then `updateOnboarding` only if name or gender changed. Lengths, height, interests and contact info (PRO-74) are checked locally first; `TEXT_CONTACT_INFO` and other field errors from the API show under the field named in `extras.field` and clear when it is edited. Leaving with unsaved changes asks first. |
| WEB-43 | `/app/profile/preview` shows the shared profile card and the full profile, side by side on desktop and card-then-sheet on phones. It is built in the browser from `me`, `myProfile` and the photo list: approved photos only (hidden ones are counted in a note), distance shown as 1 km, gender only when show-gender is on. |
| WEB-43a | `/app/profile` also holds Prompts (in the form, after Bio, saved with it), and below the form a Video card (upload / replace / delete at once, length read from a `<video>` element first) and a Spotify card (full-page redirect to connect; the `?spotify=` result is shown as a toast and removed from the URL). The full profile is one vertical column: photo 1, the video, name and details, prompts interleaved with the remaining photos (PRO-143), interests, lifestyle, Spotify (PRO-154, PRO-166). |
| WEB-44 | `/app/settings` holds Discovery, Pause and Language on the left and Account on the right (one column on phones). Discovery: shadcn Sliders for distance (2–160 km, default 80) and age (18–80, 80 shown as 80+), saved on release with `updateDiscoverySettings`; show-me genders can never be emptied, with an "Everyone" shortcut; widen-when-empty switch. Changes are optimistic and roll back on error. |
| WEB-44a | Settings has a Notifications card with the four push toggles of NTF-13 (new matches, messages, Super Likes, account updates). The web sends no push itself; the toggles are per member, so they set what the phones get. Saved at once with `updateNotificationPreferences`, rolled back with an alert on error. Discover: a `swipe` the API refuses for a reason without its own copy puts the card back with the error message (allowances are counted from rows, DIS-37, DIS-38, so there is no "counters unavailable" state); Passport shows DIS-118 `RATE_LIMITED` as "changed city a lot today". |
| WEB-45 | Pause: a switch with an explanation of what pausing does (PRO-60); `pauseProfile` / `resumeProfile`, rolled back on error. |
| WEB-46 | Language EN / VI switches the i18n locale (and the cookie) immediately, then saves it with `updateLocale`; a failed save keeps the local choice and says so. |
| WEB-46a | Privacy: the "Help improve the app" switch calls `setAnalyticsConsent` (ENG-11); the choice is stored in this browser and is off until turned on. |
| WEB-47 | Account: change or add email (code to the new address, then `confirmEmailChange`), linked sign-in methods (link Google / Apple, unlink unless it is the last one), signed-in devices with sign-out per device, Sign out, Sign out everywhere. |
| WEB-48 | Delete account: a dialog with an optional reason (≤ 500 characters), the 30-day restore note, what happens to matches and store subscriptions, and an acknowledge checkbox before Delete is enabled. Success signs the browser out, shows the purge date and goes to `/`. |

Admin console tokens (ACC-84) are separate and not handled here.

## Matches, likes you and unmatch

Code: `apps/web/app/pages/app/matches/**`, `apps/web/app/pages/app/likes.vue`,
`apps/web/app/features/matches`. Same rules as mobile ([Matching](/specs/boilerplate/matching)).

| Rule | Value |
|---|---|
| WEB-49 | **It's a match** (MAT-10, MAT-11): a dialog mounted once in the app layout, fed by `SwipeOutput.match` (deck and likes-you swipes) and the `matchCreated` subscription. It shows my main photo (`myCardPreview`) and theirs, a super-like note, "Send a message" (`/app/chats/<conversationId>`, or the match page when there is no conversation id) and "Keep swiping". Several matches queue; one match id is shown once per tab. |
| WEB-50 | **Matches page** `/app/matches`: "New matches" as a horizontal photo row with the Likes-you tile first (count from `likesYou`, blurred preview image; the first liker's photo for Gold), then "Messages" with the last message (≤ 100 characters, "📷 Photo", "You: …" for mine) and the unread count. The API's single `matches` list (30 per page) is split on the client: no `lastMessage` → new matches (newest first), otherwise messages (latest message first). A new-match tile opens the conversation (`/app/chats/<conversationId>`) when the match has one, else the match page. Skeletons while loading, load error with retry, an empty state linking to Discover. |
| WEB-51 | **Desktop sidebar**: from 1024 px every member page except `/app/matches` shows a Matches / Messages sidebar next to the nav rail, with the same lists. |
| WEB-52 | **Live updates**: `matchCreated` opens WEB-49; `matchRemoved` drops the match from the dialog queue and every list. Lists and likes-you also refetch after any match change, unmatch and on window focus (MAT-29). |
| WEB-53 | **Likes you** `/app/likes`: free and Plus see the count and the server-blurred tiles; a tile, and the note under them, say Gold is available in the mobile app (no price, no purchase, WEB-16). With `unlocked` (Gold, `LIKES_YOU`) the likers are cards, super likes badged; a card opens the full profile sheet; Pass / Like (and Super Like in the sheet) are normal swipes that take the card out at once, and a like that matches opens WEB-49. |
| WEB-54 | **Match page** `/app/matches/<matchId>` (MAT-13): the full profile, "Send a message" and "Unmatch {name}". Unmatch asks first (it is silent for the other member and cannot be undone), then calls `unmatch` and returns to `/app/matches`; `NOT_FOUND` counts as done. An ended or foreign match shows "This match is no longer available". |
| WEB-55 | The "new" dot and `markMatchSeen` (MAT-12) are not on the web yet: the API has no `markMatchSeen` and no `isNew` field. Until it does, the web shows no dots and opens It's-a-match only from the swipe result and the live event, not for unseen matches on app open. |

## Chat

Code: `apps/web/app/pages/app/chats/**`, `apps/web/app/features/chat`. Same rules as mobile
([Chat](/specs/boilerplate/chat)).

| Rule | Value |
|---|---|
| WEB-56 | **Layout**: from 768 px `/app/chats` and `/app/chats/<conversationId>` show two panes, the conversation list (320 px) and the conversation; `/app/chats` alone shows "Pick a conversation". Below 768 px the list is the page and a conversation replaces it, with a back arrow. The matches sidebar (WEB-51) is hidden on chat pages, which bring their own list. An open conversation with no messages yet (not in the list, CHA-21) heads the list, highlighted, previewing "New match · say hi", instead of the empty state. |
| WEB-57 | **List** (CHA-21, CHA-22): `conversations`, 30 per page with "Show more"; photo, first name ("Your match" while the profile is not visible), last message (≤ 100 characters, "📷 Photo", "You: …"), time (today: time; this week: weekday; older: date) and the unread count. The same list is the Messages section of `/app/matches` and the Messages tab of the sidebar. |
| WEB-58 | **Live list**: one listener of the realtime `messageAdded` event for every conversation, mounted in the app layout over the client-only realtime socket, moves the conversation to the top with the new preview and counts it unread unless it is mine or open in a focused tab. A message for a conversation not in the list (its first) refetches the list and the matches (CHA-3). The list and `unreadSummary` are refetched after a reconnect, on tab focus / visibility, coming back online and after any match change (CHA-15). |
| WEB-59 | **Unread badge** (CHA-20): `unreadSummary.messages` on the Chat tab of the rail and the phone tab bar, and as a `(n)` prefix of the browser tab title; `99+` above 99. |
| WEB-60 | **Conversation**: the newest 50 messages, older pages of 50 as the top scrolls into view (reading position kept); day separators; the view stays at the bottom for new messages when it was there or the message is mine. The header links to the match page (WEB-54). After a reconnect or focus, `messages(after: <newest id>)` until `hasPreviousPage` is false (CHA-15). |
| WEB-61 | **Sending** (CHA-6, CHA-9): optimistic; each message gets a `crypto.randomUUID()` `clientMessageId`, shown faded until the server copy (mutation result or `messageAdded`) replaces it. A failed send shows the reason (rate limit, too long, photo refused, offline, other) with Retry (same `clientMessageId`, so never doubled) and Remove. Text is trimmed and 1–1000 characters; a counter appears in the last 100. |
| WEB-62 | **Keyboard**: `Enter` sends, `Shift+Enter` breaks the line, nothing is sent while an IME is composing. The deck's arrow keys never fire from the message box. |
| WEB-63 | **Photos** (CHA-7): from the photo button (several files), a pasted image or a drop on the conversation. Each is re-encoded on a canvas as JPEG 0.85, longest side ≤ 1600 px, never upscaled (EXIF orientation applied, metadata dropped); files over 10 MB or that the browser cannot decode are refused before upload. Then `createChatPhotoUpload` → `PUT` → `sendMessage(photoUploadId)`; a retry after a successful PUT only resends the message. A photo opens full size in a lightbox. An expired signed URL (5 min) is refetched once by paging `messages(before: <next id>, first: 1)`. |
| WEB-64 | **Typing** (CHA-19): `setTyping(true)` at most every 3 s while the box has text, `setTyping(false)` on send, blur, clearing the box and leaving. The other member's `typingChanged` shows three dots for up to 6 s unless refreshed; their next message hides them. |
| WEB-65 | **Read** (CHA-11, CHA-17, CHA-18): `markConversationRead` up to the newest message from the other member, only while the bottom of the conversation is on screen and the tab is visible and focused; never twice for the same id. Under my last message: "Sending…", "Sent" or "Seen" (their `otherLastReadMessageId` and live `conversationRead`). A receipt of mine from another device clears the unread count. |
| WEB-66 | **Closed** (CHA-24..29): `NOT_FOUND` (or `CONVERSATION_CLOSED`) from any chat operation, a refused subscription that the `conversation` refetch confirms, or a match change that leaves the conversation unreachable, removes it from the list and returns to `/app/chats` without a message. No web push (see below). |

## Safety

[Safety](/specs/boilerplate/safety) SAF-1..17 on the web.

| Rule | Value |
|---|---|
| WEB-67 | **Entry points** (SAF-1, SAF-9): a "…" menu with Report and Block on the full profile sheet (deck and Gold likes-you, context `PROFILE`), the match page `/app/matches/<id>` (`MATCH`, with the match's conversation id) and the chat header (`CHAT`, with the conversation id, SAF-12). Choosing an item closes the sheet first. The dialogs are mounted once in the app layout, so they and the report confirmation survive the navigation that follows. |
| WEB-68 | **Block**: a confirm dialog (silent, permanent, ends the match and conversation) → `blockUser`. `NOT_FOUND` counts as done. Success shows "{name} is blocked." |
| WEB-69 | **Report**: the eight reasons in the spec's order → an optional note (≤ 500 characters, with counter; required for "Something else") with "Reporting also blocks {name}" and, from a chat, a note that recent messages are attached → `reportUser` → "Thanks, we'll review this" until closed. `RATE_LIMITED` and `DETAILS_REQUIRED` are shown in the dialog; `NOT_FOUND` closes it with "This person is no longer on Boilerplate" and evicts them like a block. |
| WEB-70 | **Eviction** (SAF-3): as soon as a block or report succeeds, the person leaves this tab's deck, likes-you, match lists and conversation list without waiting for a refetch, the lists then refetch, and the page goes to `/app/matches` (match page) or `/app/chats` (chat); from a profile sheet the deck stays. |
| WEB-71 | **Safety center** `/app/safety`, linked from Settings: "Report someone you unmatched" lists `reportableContacts` (photo, first name, matched and ended dates) with Report only (`PAST_CONTACT`, SAF-13); it stands in for mobile's Settings → Past matches. Links to the Community Guidelines and Support open in a new tab. |
| WEB-72 | **Moderation notice**: a warning from moderation (`myModerationNotices`) is shown as a blocking dialog after sign-in and on tab focus; see [Moderation](/specs/boilerplate/moderation#member-notices-apps) MOD-36..38. |

## Dates and time zones

Every date on the web is formatted in the current UI language (ENG-143), never in the browser's language.

- A moment (a message sent, a session last used, maintenance ends, a subscription renews, a purge or suspension date) shows in the viewer's own time zone, the browser's default. The member reads "until 9:30 PM" as their local time.
- A calendar day the API stores as UTC midnight (a legal document's publish date, a metrics day `YYYY-MM-DD`) is formatted in UTC (`calendarDate`), so it never moves to the day before west of Greenwich.
- Day boundaries that are product rules (the daily like reset, metrics days) are computed by the API or `@repo/core` in `PRODUCT_TIME_ZONE`; the web only shows the timestamp it receives, counting down to it with `useCountdown`.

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
