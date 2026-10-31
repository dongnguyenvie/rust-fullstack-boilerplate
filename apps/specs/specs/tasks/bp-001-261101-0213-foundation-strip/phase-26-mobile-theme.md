---
title: "BP-1.26 Mobile: shared theme and UI dating leftovers"
id: BP-1.26
kind: phase
plan: BP-1
status: todo
area: mobile
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.18]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 26
---

# BP-1.26 Mobile: shared theme and UI dating leftovers

Plan: [BP-1](./plan)

## Goal

`pnpm check:strip apps/mobile` has no hits in shared theme / UI / core files (BP-1.18 Notes): no super like, boost, gold or match colours, no `superLike` button variant, no `birthday` in the scrubber.

## Spec

ENG-561; `docs/new-project.md` §3.9.

## Files owned

- Modify: `apps/mobile/src/shared/theme/colors.ts`, `apps/mobile/tailwind.config.js`, `apps/mobile/src/shared/ui/**` (e.g. `Button` variants), `apps/mobile/src/core/observability/scrub.ts`, `scripts/strip-terms.mjs` (ALLOW only).
- Not owned: `features/**` and `app/**` (BP-1.19, BP-1.20).

## Steps

1. Merge `origin/plan/bp-1`. `pnpm check:strip apps/mobile` and list hits in owned files.
2. Remove dating tokens and variants; replace any usage in shared UI with a neutral variant (`primary`). If a feature file still uses a removed token, leave it and list it in Notes for BP-1.19/1.20 (do not edit features).
3. The ban reason `underage` in `features/auth` comes from the API (SAF/MOD rules kept): ALLOW it in `scripts/strip-terms.mjs` with that reason.

Always: commit on `task/bp-1-26` as you go (`mobile: <what>`, last line `BP-1.26`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-26` to origin (never `plan/bp-1` / `master`). No tests.

## Acceptance

- [ ] No strip hits in owned files.

## Gates

- [ ] `pnpm --filter mobile typecheck` (errors only in BP-1.19/1.20 paths are expected), `pnpm lint:names`, `pnpm format:check`, `pnpm check:strip apps/mobile` for owned paths.

## Notes

## Log
