---
title: "BP-1.16 Web: photo gallery and block or report demo, subscriptions out"
id: BP-1.16
kind: phase
plan: BP-1
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-16
blocked_by: [BP-1.14]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 16
started: "2026-11-01"
finished: "2026-11-01"
minutes: 3
---

# BP-1.16 Web: photo gallery and block or report demo, subscriptions out

Plan: [BP-1](./plan)

## Goal

Web photo gallery and block/report demo; no subscriptions UI.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Modify: `features/photos` → gallery page `pages/app/gallery`, `features/safety` → block/report actions reused on the members list and member gallery; remove what referenced profiles.

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Gallery: upload, list, delete, reorder own; view a member's gallery from members list.

Always: commit on `task/bp-1-16` as you go (`<area>: <what>`, last line `BP-1.16`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-16` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:web`, `pnpm check:strip apps/web` (for owned paths).

## Notes

- From BP-1.9: photos API changed shape: responses wrap {data}, ids instead of objects, flat upload (presign+confirm, HEIC normalised on confirm). See BP-1.9 Notes. (from BP-1.9)

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 3m: Gallery /app/gallery (own photos: upload via presign+confirm, delete, reorder by ids; members list with search/paging and block/report menu), /app/gallery/:id member gallery with block/report; photo moderation status and past-contact reportable list removed; safety center now points to members list; home link, routes, EN/VI keys added. Not green repo-wide: web typecheck/i18n still fail only in chat/admin files owned by other phases (conversation.vue matchDetail, inbox.vue matches, admin photos/verifications, chat calls i18n keys). Touched outside owned files: routes.ts, views/app/home/view.vue, i18n en/vi (needed). Tests needed: unit use-my-photos (upload flow, reorder rollback), use-member-directory paging; integration gallery page; http memberPhotos NOT_FOUND when blocked.
