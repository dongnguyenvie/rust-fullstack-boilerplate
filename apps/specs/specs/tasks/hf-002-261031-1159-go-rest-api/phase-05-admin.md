---
title: "HF-2.5 API Go: admin console backend"
id: HF-2.5
kind: phase
plan: HF-2
status: in-progress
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

- [ ] Each admin GraphQL operation of the admin module has a REST operation under `/v1/admin`.
- [ ] Every staff operation declares its permission.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*. No tests, DB or server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-5)
