---
title: "BP-1.2 Spec: dating spec files out, index and engineering examples"
id: BP-1.2
kind: phase
plan: BP-1
status: done
area: spec
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-2
blocked_by: [BP-1.1]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 2
started: "2026-11-01"
finished: "2026-11-01"
minutes: 1
---

# BP-1.2 Spec: dating spec files out, index and engineering examples

Plan: [BP-1](./plan)

## Goal

The dating spec files are gone and `_index.md` / engineering examples describe the boilerplate (§3.11 spec part, delete side).

## Spec

ENG-92, ENG-541, ENG-562; pitfall 11, 12.

## Files owned

- Delete: spec files `profile.md`, `discovery.md`, `matching.md` (and any other file whose module is removed — check front-matter `prefixes`).
- Modify: `apps/specs/specs/boilerplate/_index.md` (product placeholder, glossary, principles, constants, module map; keep *Spec conventions*), `engineering.md` examples ENG-401, ENG-91, ENG-109, ENG-122, ENG-123, ENG-517 (rewrite with kept modules), `web.md`, `web-shell.md`, `app-settings.md` (routes/examples only).
- Not owned: kept module files (`chat.md`, `moderation.md`, `subscriptions.md`, `safety.md`, photos, `accounts.md`, `notifications.md`, `admin.md`) — BP-1.3.

## Steps

1. Read §2 *Tooling, spec, repo* and §3.11.
2. Delete the files; rewrite `_index.md` as above (product: one paragraph from plan BP-1 *Overview*).
3. Rewrite the listed ENG examples to `users` / `support` / `chats`.
4. `pnpm check:strip --group prefixes apps/specs` and fix spec-side hits; code-side citations are the API/client phases' job — list counts in Notes.

Always: commit on `task/bp-1-2` as you go (`<area>: <what>`, last line `BP-1.2`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-2` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] No spec file of a removed module; `_index.md` spec map built only from kept files.

## Gates

- [ ] `pnpm gates:spec`, `pnpm check:strip apps/specs` (spec-side), `pnpm format:check`.

## Notes

- Deleted `profile.md`, `discovery.md`, `matching.md` (prefixes PRO, DIS, MAT; no other module file removed). `_index.md` rewritten (product, glossary, P1..P7 with withdrawn stubs, constants, module map); engineering examples ENG-91/109/122/123/401/517/350/42 and web routes in `web.md`, `web-shell.md` rewritten.
- `pnpm gates:spec`, `check:strip --group prefixes apps/specs` (0 hits) and `format:check` pass. Full `check:strip apps/specs` still reports ~219 leftovers, all rule bodies in kept files (engineering 108, subscriptions 85, web 64, safety 53, chat 30, notifications 25, moderation 23, admin 16, accounts 14, web-shell 6, app-settings 1): BP-1.3 (kept modules) and the web/mobile phases; web.md swipe/matches/likes sections and mobile-tree rules (ENG-344, 375, 376, 492) are not rewritten here.
- For BP-1.3: photo rules (PRO-20..28, PHOTO_LIMITS) lived in the deleted `profile.md`; the photos gallery needs a home in a kept file (accounts.md or a new photos spec). `chat.md` CHA-1 etc. still say match-based; `_index.md` P4 already states the ConversationGate. `_index.md` P1, P5, P6 are withdrawn stubs; the photos constants row says "BP-1.9 may trim".
- Tests needed: none (spec only).

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 1m: dating spec files deleted, _index and engineering examples rewritten
