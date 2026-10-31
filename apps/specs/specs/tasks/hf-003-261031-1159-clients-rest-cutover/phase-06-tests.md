---
title: "HF-3.6 Tests: full gates, e2e web smoke, API boots"
id: HF-3.6
kind: phase
plan: HF-3
status: todo
area: test
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-2.6, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5]
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 6
---

# HF-3.6 Tests: full gates, e2e web smoke, API boots

Plan: [HF-3](./plan)

## Goal

The whole repo passes its full gates, the API and its worker boot, and the web smoke runs end to
end against the Go API; every bug found is a fix phase.

## Spec

Kept rules of `accounts.md`, `admin.md`, `app-settings.md`, `web.md`, `web-shell.md`.

## Files owned

- Modify: `scripts/e2e-web/**`, test files only. Implementation code: never; each bug becomes
  `pnpm task fix HF-3.6 "<wrong behaviour>" --area <area> --test "<command>"`.

## Steps

1. `pnpm install && pnpm generate && pnpm typecheck:all`.
2. Dev stack up (`docker compose -f docker-compose.dev.yml up -d`), `pnpm --filter api db:migrate`,
   `pnpm --filter api seed`, `pnpm --filter api test`.
3. Boot `pnpm --filter api dev`; `pnpm --filter web dev`; `pnpm e2e:web` (sign in by email OTP
   through Mailpit, home, settings, support request, admin sign-in with TOTP, admin users list).
4. Mobile: `pnpm --filter mobile typecheck` only (device run is manual; note the dev client rebuild).

## Acceptance

- [ ] Every command above passes, or each failure has a fix phase.

## Gates

- [ ] The commands of *Steps*.

## Notes

## Log
