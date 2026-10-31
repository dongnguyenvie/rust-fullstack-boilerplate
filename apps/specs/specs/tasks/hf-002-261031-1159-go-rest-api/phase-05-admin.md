---
title: "HF-2.5 API Go: admin console backend"
id: HF-2.5
kind: phase
plan: HF-2
status: todo
area: api
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 5
---

# HF-2.5 API Go: admin console backend

Plan: [HF-2](./plan)

## Goal

Module `admin` in `apps/api-go` serves staff sign-in (password + TOTP), admin sessions, RBAC,
admin accounts, the audit log and the dashboard metrics of `admin.md` over REST.

## Spec

`admin.md` (kept rules). Reference: `apps/api/src/modules/admin/**` (cut `admin-users` reads of
report, profile, photo, entitlement, swipe, match, message; `AdminMetric` keeps only kept data).

## Files owned

- Create: `apps/api-go/module/admin/**`, `migrations/<ts>_admin_*.sql` only if the baseline lacks
  something, `apps/api-go/cmd/seed/` (first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, legal v1,
  app config defaults, as `apps/api/prisma/seed.ts` and `seed/admin.ts`; no demo members).
- Modify: `apps/api-go/internal/app/modules.go` (append), `apps/api-go/package.json` (`seed` script),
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
5. Metrics: counts of kept data only; read other modules through their `port` (`module/users/port`
   from HF-2.3: if it is not merged yet, declare the interface you need in `admin/biz` and leave a
   Note for the coordinator to wire it).
6. Append to `internal/app/modules.go`.

## Acceptance

- [ ] Each kept admin GraphQL operation of this module has a REST operation under `/v1/admin`.
- [ ] Every staff operation declares its permission.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*. No tests, DB or server.

## Notes

## Log
