---
title: "HF-2.5 API Go: admin console backend"
id: HF-2.5
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-5
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 5
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.5 API Go: admin console backend

Plan: [HF-2](./plan)

## Goal

Module `admin` in `apps/api` serves staff sign-in (password + TOTP), admin sessions, RBAC,
admin accounts, the audit log and the dashboard metrics of `admin.md` over REST.

## Spec

`admin.md` Reference: `REF/src/modules/admin/**`. Staff operations over another module's data
(reports, photos, appeals, promo codes, …) live in that module's `transport/http` (HF-2.3, HF-2.4,
HF-3.x); this phase owns the admin core.

## Files owned

- Create: `apps/api/module/admin/**`, `migrations/<ts>_admin_*.sql` only if the baseline lacks
  something, `apps/api/cmd/seed/` (first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, legal v1,
  app config defaults, as `REF/prisma/seed.ts` and `REF/prisma/seed/admin.ts`; plus `seed-demo` for the demo members of `REF/prisma/seed/demo-members.ts` (`SEED_DEMO*`)).
- Modify: `apps/api/internal/app/modules.go` (append), `apps/api/package.json` (`seed` script),
  `common/apperror/codes.go`, `internal/enum` (add only).

## Steps

1. Sign-in: email + password (`component/hasher` argon2id), TOTP enrolment / verify
   (`github.com/pquerna/otp`), lockout / rate limit, admin access token with its own audience,
   sign-out; implement `middleware.AdminAuth`'s validator.
2. RBAC: roles and permissions from `packages/core` (`rbac.ts`, `permission`, `role-name`) mirrored
   in `internal/enum`; `RequirePermission` checks the admin's role; optimistic concurrency where
   the NestJS module had it.
3. Admin accounts: invite (mail `admin-invite`), list, change role, disable, reset TOTP.
4. Audit log: implement `component/audit.Writer` storage; list / filter operation.
5. Metrics (every `AdminMetric`, swipes / matches / messages / revenue included): `admin/biz`
   declares one `MetricSource` interface; each module provides its counts later; wire no-op sources
   in `internal/app/noop.go` for modules not merged yet. Admin user detail: the same pattern
   (`UserDetailSection` providers).
6. Append to `internal/app/modules.go`.

## Acceptance

- [x] Each admin GraphQL operation of the admin module has a REST operation under `/v1/admin`.
- [x] Every staff operation declares its permission.

## Gates

- [x] The five commands in [HF-2](./plan) *Gates of every API phase*. No tests, DB or server.

## Notes

- Operations (`/v1/admin`): `adminSignIn`, `adminVerifyTotp`, `adminSetupTotp`, `adminConfirmTotp`,
  `adminRefresh`, `adminSignOut`, `adminChangePassword`, `adminMe`, `adminAccounts`,
  `adminCreateAccount`, `adminSetAccountRole`, `adminDisableAccount`, `adminEnableAccount`,
  `adminResetTotp`, `adminAuditLog`, `adminMetrics`, `adminUsers`, `adminUser`.
- Providers wired to no-ops in `internal/app/noop.go`: `noopMetricSource` (TODO HF-2.3 / HF-3.x:
  each module returns its `port.MetricSource`, added with `admin.WithMetricSources`) and
  `noopUserDirectory` (TODO HF-2.3: `port.UserDirectory` + `port.UserDetailSection`s via
  `admin.WithUserDirectory` / `admin.WithUserDetailSections`; until then `adminUsers` is empty and
  `adminUser` is NOT_FOUND). `adminUser` returns `{ id, sections: { <name>: ... } }`, one entry per
  providing module, instead of the fixed GraphQL object.
- ADM-20 (temporary password): `Guards.AdminAuth` refuses such an admin with
  PASSWORD_CHANGE_REQUIRED; only me, sign-out and change-password use the module's own
  middleware that lets them through.
- Audit rows are written after the change commits (`audit.Writer` has no transaction), not in the
  same transaction as in NestJS. `permission_denied` is not audited: `middleware.RequirePermission`
  (HF-2.1) does not write it; a follow-up on that middleware can.
- `optimistic-concurrency.ts` is not used by the admin module in the reference, so it is not
  ported; `RESOURCE_VERSION_CONFLICT` stays in the shared error codes for the modules that use it.
- The sign-in challenge is a token with audience `admin-challenge` whose `SessionID` claim carries
  its purpose (`verify` / `enrol`).
- Invite mail is a plain message composed in `module/admin/module.go` with the mailer component.
  TODO(HF-2.4): render the `admin-invite` template once the email module is merged.
- The metrics jobs `admin.metrics.daily` (cron 00:10 UTC+7) and `admin.metrics.backfill`
  (`{"days":n}`) are registered; the backfill on an empty table is not enqueued at boot (enqueue it
  once, e.g. from the worker start, in a later ticket).
- Seed: `pnpm --filter api seed` (legal v1 EN/VI, `default` app config, first admin; `SEED_DEMO=true`
  adds the demo members) and `pnpm --filter api seed:demo` (demo members only, `SEED_DEMO_*`).
  Added `github.com/pquerna/otp` and `github.com/jackc/pgx/v5` (direct) to `go.mod`.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-5)
- 2026-10-31 in-progress → done (task/hf-2-5): admin module: staff sign-in + TOTP, sessions, accounts, audit log, metrics, member console providers, seed
