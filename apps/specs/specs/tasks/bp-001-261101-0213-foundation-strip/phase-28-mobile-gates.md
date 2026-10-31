---
title: "BP-1.28 Mobile: gates green on the merged plan"
id: BP-1.28
kind: phase
plan: BP-1
status: todo
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.19, BP-1.20, BP-1.26]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 28
---

# BP-1.28 Mobile: gates green on the merged plan

Plan: [BP-1](./plan)

## Goal

`pnpm gates:mobile` passes on `plan/bp-1` now that every mobile phase (1.18, 1.19, 1.20, 1.26) is merged: no leftovers between the parallel phases.

## Spec

ENG-564; `docs/new-project.md` §3.9 mobile gate.

## Files owned

- Modify: anything under `apps/mobile/**` needed to make the gate green (imports, unused exports, i18n keys, `package.json` deps such as an unused `libphonenumber-js`), `scripts/strip-terms.mjs` ALLOW only with a reason.
- No new features, no behaviour changes.

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Run `pnpm gates:mobile` and `pnpm check:strip apps/mobile`; fix every failure. A failure that needs a product decision: list it in Notes, do not guess.
3. Re-run the gate; paste the final result in Notes.

Always: commit on `task/bp-1-28` (`mobile: <what>`, last line `BP-1.28`), merge `origin/plan/bp-1` before the final gate, push `task/bp-1-28` to origin. No tests.

## Acceptance

- [ ] `pnpm gates:mobile` green; `check:strip apps/mobile` clean or ALLOWed with reasons.

## Gates

- [ ] `pnpm gates:mobile`, `pnpm check:strip apps/mobile`.

## Notes

## Log
