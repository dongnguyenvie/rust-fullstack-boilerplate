---
title: "HF-2.3 API Go: auth and users"
id: HF-2.3
kind: phase
plan: HF-2
status: in-progress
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

- [ ] Each GraphQL operation of auth and users has a REST operation (same `operationId` name).
- [ ] No import of another module except `module/*/port`.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*. No tests, DB or server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-3)
