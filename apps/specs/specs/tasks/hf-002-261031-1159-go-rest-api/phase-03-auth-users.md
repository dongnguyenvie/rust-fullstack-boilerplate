---
title: "HF-2.3 API Go: auth and users"
id: HF-2.3
kind: phase
plan: HF-2
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-2-3
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 3
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.3 API Go: auth and users

Plan: [HF-2](./plan)

## Goal

Modules `auth` and `users` in `apps/api` serve every member operation of `accounts.md`
over REST, with the same behaviour as the NestJS modules.

## Spec

`apps/specs/specs/heart-flint/accounts.md`, `notifications.md` for consent where it
touches sign-up. Reference behaviour: `REF/src/modules/auth/**`, `REF/src/modules/users/**`
(all of it: `passport/`, birthday, gender, `interestedIn`, location, underage block, every
onboarding step). Photos are HF-3.1: users declares the interface it needs in its `biz`.

## Files owned

- Create: `apps/api/module/auth/**`, `apps/api/module/users/**`, new migrations
  `migrations/<ts>_auth_*.sql` / `<ts>_users_*.sql` only if the baseline lacks something.
- Modify: `apps/api/internal/app/modules.go` (append two lines), `apps/api/common/apperror/codes.go`
  and `internal/enum` (add only).

## Steps

1. Read the plan *Design* and `apps/api/README.md`; follow the layout of `module/<name>`.
2. `auth`: email OTP request / verify (`AUTH_OTP_SECRET`, rate limits on the `ratelimit` component),
   Google (`google.golang.org/api/idtoken`), Apple (JWKS verify of the identity token), Facebook
   (Graph debug_token), phone OTP through `component/sms` drivers (`SMS_PROVIDER`,
   `SMS_ALLOWED_COUNTRIES`, the `email` sandbox), device sessions (access JWT `AUTH_ACCESS_TTL_S`,
   refresh token rotation `AUTH_REFRESH_TTL_DAYS`, `AUTH_MAX_SESSIONS`, list / revoke), consent,
   sign-out. Ban list and sanction appeals: declare `BanListChecker` / `SanctionAppeals` in
   `auth/biz`, wire no-op adapters in `internal/app/noop.go` until HF-3.4. Implement `middleware.MemberAuth`'s validator (session still active, member not
   deleted; cache the lookup with a short TTL and drop it on revoke / delete).
3. `users`: `GET/PATCH /v1/me`, every onboarding step of `accounts.md` (name, birthday + underage
   block, gender, interested in, location, …) → `ACTIVE`, passport (travel mode), locale, email change and phone
   change (OTP), identities link / unlink, account deletion with grace + restore and the purge job
   (`queue` + schedule), data export job (zip to S3 via `uploadprovider`, mail when ready),
   last-active touch (throttled through `cache`). Admin operations over members
   (`/v1/admin/users`, list / detail / actions of `admin.md` that only read or change `users`
   data; detail sections owned by HF-3 modules come later through interfaces) with `RequirePermission`. Expose `module/users/port` (lookup by id, email; used by
   support, notifications, admin).
4. Mails through `component/mailer` with the template names of `packages/email`
   (`otp-code`, `email-changed-notice`, `data-export-ready`); HF-2.4 provides the renderer, so call
   the `mailer` interface by template name and data only.
5. `module/users/registry.go`: the member-data registry (ENG-129): every table holding member data
   with its purge and export behaviour; HF-2.6 `check:user-data` reads it.
6. Append both modules to `internal/app/modules.go`; `go run ./cmd/openapi` lists the operations.

## Acceptance

- [x] Each GraphQL operation of auth and users has a REST operation (same `operationId` name).
- [x] No import of another module except `module/*/port`.

## Gates

- [x] The five commands in [HF-2](./plan) *Gates of every API phase*. No tests, DB or server.

## Notes

- Operations: auth (tag `auth`, 14) `requestEmailOtp`, `verifyEmailOtp`, `requestPhoneOtp`,
  `verifyPhoneOtp`, `phoneCountries`, `signInWithGoogle`, `signInWithFacebook`, `signInWithApple`,
  `refreshSession`, `acceptConsent`, `signOut`, `signOutEverywhere`, `mySessions`, `revokeSession`;
  users (tag `users`, 24) `me` (`GET /v1/me`), `updateOnboarding` (`PATCH /v1/me`),
  `confirmBirthday`, `updateLocation`, `completeOnboarding`, `updateLocale`, `myIdentities`,
  `link{Google,Facebook,Apple}Identity`, `unlinkIdentity`, `request/confirm{Email,Phone}Change`,
  `myDataExport`, `requestDataExport`, `downloadDataExport`, `deleteAccount`, `restoreAccount`
  (`POST /v1/account-restores`, public), `searchPlaces`, `myPassport`, `setPassportLocation`,
  `clearPassport`. `adminUsers` / `adminUser` stay in the admin module (HF-2.5): users provides
  `adminport.UserDirectory`, the detail sections `account`, `member`, `sessions` and a
  `MetricSource` (DAU / WAU / MAU, SIGN_UPS, ONBOARDING_COMPLETIONS), wired in `modules.go`;
  `noopUserDirectory` is removed.
- Error extras (approved by the coordinator): `apperror.Error.Extra` + `WithExtra(k, v)`, rendered
  as the `extra` member of the problem body (`common/apperror/apperror.go`,
  `common/apperror/problem/problem.go`, both outside Files owned). Per code: `OTP_COOLDOWN` and
  `RATE_LIMITED` `retryAfterSeconds`; `OTP_INVALID` `attemptsLeft`; `ACCOUNT_SUSPENDED` `until`
  (+ appeal fields on sign-in); `ACCOUNT_BANNED` `appealStatus`, `reasonCategory`, `appealToken`
  (sign-in only); `ACCOUNT_PENDING_DELETION` `purgeAt`, `restoreToken` (sign-in) or `purgeAt`
  (refresh); `ONBOARDING_INCOMPLETE` `nextStep` or `consentRequired`; `EXPORT_RATE_LIMITED`
  `retryAt`; `TEXT_CONTACT_INFO` `field`, `rule`.
- Wiring (`internal/app`): `modules.go` builds `appconfig` before `auth` (auth's legal versions are
  `ac.Legal()`), then `auth.New(d, auth.Providers{...})` and `users.New(d, users.Providers{...})`
  with `au.Accounts()`; the appconfig entry of the list became `ac`. No-ops added to `noop.go`:
  `noopBanList`, `noopSanctionAppeals` (TODO HF-3.4), `noopPhotos` (TODO HF-3.1: onboarding stops at
  `PHOTOS` until then), `noopEntitlements` (TODO HF-3.5: passport refused), `noopAdminUserIndex`
  (TODO HF-3.4 / HF-3.5: report-id search, tier, flagged and open-report filters match nobody).
- `auth/port` holds the shared DTOs (`DeviceInput`, `AuthPayload`, `BanListQuery`, `AppealOffer`, ...),
  the `Accounts` interface users consumes and `ConsentGuard` (the NestJS `ConsentGuard`, a huma
  middleware after `MemberAuth`). `users/port` exposes `Members` and `Passports` (not wired to any
  consumer yet: support and notifications still read `users` rows directly).
- Both modules read the account tables directly (`users`, `identities`, `sessions`, `consents`),
  as the NestJS auth and users services did. The member validator checks the live session and that
  the member is not deleted (cached 60 s, dropped on revoke / delete) and also does the DIS-80
  last-active touch (throttled through `cache`), since it is the one per-request hook.
- Deletion revokes the sessions right after the status change, not in the same transaction
  (auth owns sessions); the validator already refuses a deleted member.
- The purge deletes the users / auth rows, data export files and rows, passport and recents, then
  publishes `users.purged`; files, photos and profile videos (purged in the NestJS purge service)
  move to their modules' `users.purged` listeners (registry: `module/users/registry.go`).
- Data export: `account.json`, `consents.json` and README here; the other files come from
  `biz.ExportSource`s that HF-3 modules provide (none wired yet). The ZIP is uploaded with a
  presigned PUT (`uploadprovider` has no server-side put).
- First name contact-info check: only the social-word rule of `findContactInfo` can match a name
  that passes the first-name pattern, so only that rule is ported (`hasSocialHandle`).
- Libraries added: `google.golang.org/api` (idtoken), `github.com/nyaruka/phonenumbers`,
  `github.com/lib/pq` (text[]), `golang.org/x/text` (country names, folding); Apple and Facebook
  JWKS are verified with `golang-jwt` and a small key cache (`module/auth/idp`).

## Log

- 2026-10-31 todo → in-progress (task/hf-2-3)
- 2026-10-31 in-progress → done (task/hf-2-3): auth (OTP email/phone, Google/Apple/Facebook, sessions, consent, member validator) and users (onboarding, passport, identities, contact changes, deletion/restore/purge, data export, admin directory/sections/metrics) in Go
