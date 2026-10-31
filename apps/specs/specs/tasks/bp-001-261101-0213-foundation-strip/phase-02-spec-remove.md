---
title: "BP-1.2 Spec: dating spec files out, index and engineering examples"
id: BP-1.2
kind: phase
plan: BP-1
status: todo
area: spec
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.1]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 2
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

## Log
