---
title: BP-1.22 Docs and agent guides
id: BP-1.22
kind: phase
plan: BP-1
status: done
area: docs
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-22
blocked_by: [BP-1.2, BP-1.3, BP-1.15, BP-1.16, BP-1.17, BP-1.19, BP-1.20, BP-1.21, BP-1.24, BP-1.25, BP-1.26, BP-1.27, BP-1.28]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 22
started: "2026-11-01"
finished: "2026-11-01"
minutes: 2
---

# BP-1.22 Docs and agent guides

Plan: [BP-1](./plan)

## Goal

Docs and agent guides describe the boilerplate (§3.11 docs part). Not in this phase (moved to BP-1.30): `docs/new-project.md`, `scripts/strip-terms.mjs`, spec drift notes, the repo-wide strip sweep; leave those Notes items for BP-1.30.

## Spec

ENG-536.

## Files owned

- Modify: `docs/*.md`, `apps/api/README.md`, package READMEs, `SUMMARY.md` (foundation feature list + demo modules), root `CLAUDE.md` app rows, `apps/*/CLAUDE.md`, `mockups/` (remove the dating redesign or mark it as reference). Not owned: `docs/new-project.md`, `scripts/strip-terms.mjs`, `apps/specs/**` (BP-1.30).

## Steps

1. Merge `origin/plan/bp-1`.
2. Worked examples use kept modules (`chats` instead of `matches` in `docs/api-architecture.md`).

Always: commit on `task/bp-1-22` as you go (`<area>: <what>`, last line `BP-1.22`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-22` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] No Heart Flint wording; module lists match `ls apps/api/module`.

## Gates

- [ ] `pnpm gates:docs`, `pnpm check:strip docs` (except `docs/new-project.md`), `pnpm format:check`.

## Notes

- Leftovers from BP-1.2: engineering.md dating terms (~108, incl. mobile-tree rules ENG-344/375/376/492) and app-settings.md (1) to rewrite; run check:strip apps/specs to 0. (from BP-1.2)
- From BP-1.3: _index.md Spec conventions cites SUB-2/TIER_QUOTAS (now SUB-48); engineering.md cites withdrawn SUB-29 and MOD-67: rewrite. (from BP-1.3)
- Spec drift from BP-1.13: engineering.md analytics rows (match_created, first_like, swipe_made, deck_viewed, profile_opened; ENG-15/17/34, acceptance 3); users first_name social-handle check vs withdrawn SAF-30..32 and core text-rules.ts. (from BP-1.13)
- Final strip sweep (from BP-1.24): run pnpm check:strip on the whole repo and clear what is left: packages/core rbac/permission/time 'birthday', packages/repo-skills 'matches' variable (rename or ALLOW with reason), ADM-40 / ENG-404 text about demo members in metrics. (from BP-1.24)

## Log

- 2026-11-01 todo → in-progress (Nolan)

- Done: `docs/api-architecture.md` worked example now on `chats`; module and component lists, `SUMMARY.md` rewritten (foundation + demo modules, principles), app rows, api guides, mockup marked reference-only.
- For BP-1.30: root `README.md` still describes a Tinder-style dating app (not owned here); `SUMMARY.md` and `CLAUDE.md` ALLOW entries for 'Heart Flint' in `scripts/strip-terms.mjs` can go (SUMMARY no longer says it).
- `mockups/boilerplate-redesign.html` keeps its swipe/match screens under a REFERENCE ONLY banner (kept, not deleted).
- Tests needed: none (docs only).
- 2026-11-01 in-progress → done (Nolan) in 2m: docs and agent guides describe the boilerplate; chats worked example, SUMMARY rewrite
