---
title: "BP-1.17 Web: admin console trimmed"
id: BP-1.17
kind: phase
plan: BP-1
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-17
blocked_by: [BP-1.14]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 17
started: "2026-11-01"
finished: "2026-11-01"
minutes: 4
---

# BP-1.17 Web: admin console trimmed

Plan: [BP-1](./plan)

## Goal

Admin console keeps foundation features and the slim moderation queue.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Modify: `features/admin-queues` (reports, appeals only; no photo review / verification / flags of removed modules), `admin-ban-list` keep, `admin-users` and `admin-metrics` sections trimmed, `pages/admin/index`, `ADMIN_NAV`.

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Follow the admin tags left in Orval; remove dead permissions in nav.

Always: commit on `task/bp-1-17` as you go (`<area>: <what>`, last line `BP-1.17`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-17` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:web`, `pnpm check:strip apps/web` (for owned paths).

## Notes

- Removed: photo review and selfie verification queues (pages, views, composables, dialogs, routes, dashboard tiles, reason lists, audit actions, `admin.queues.photo|verification` and other dead i18n keys in EN and VI), user detail dating profile fields and swipe / match counts and photo screening columns, `SWIPES` / `MATCHES` metrics, clear-content action, promo-code audit actions and keys. Kept: reports, appeals, flags (API still serves `adminFlagQueue`), ban list, users (photos tab as plain gallery), metrics, audit, campaigns, support, legal, settings, admins.
- Touched beyond "Files owned" because the removed queues lived there: `pages/admin/*`, `views/admin/*`, `core/navigation/routes.ts` (admin routes), `features/admin`, `admin-audit`, `i18n/locales/{en,vi}.json` (admin keys only).
- Gates: admin has 0 type errors; `gates:web` as a whole stays red from other phases (chat BP-1.15, photos / safety BP-1.16: type errors in `features/chat`, `features/photos`, `features/safety`, 11 `check:i18n` problems all `calls.*` in chat). `check:strip apps/web` leftovers in admin: only `underage` (kept report reason) and a "matches" word in `search-input.vue` comment.
- Tests needed: unit: `availableActions` / `ACTION_PERMISSION` without clear-content; http / e2e: admin dashboard tiles, user detail tabs render with the generated hooks.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 4m: Admin console trimmed: photo/verification queues, dating profile fields, clear-content and promo-code leftovers out; admin type-clean
