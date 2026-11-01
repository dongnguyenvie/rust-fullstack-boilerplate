---
title: "BP-1.30 Spec drift, final strip sweep, new-project guide for the next fork"
id: BP-1.30
kind: phase
plan: BP-1
status: done
area: docs
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-30
blocked_by: [BP-1.22, BP-1.29]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 30
started: "2026-11-01"
finished: "2026-11-01"
minutes: 7
---

# BP-1.30 Spec drift, final strip sweep, new-project guide for the next fork

Plan: [BP-1](./plan)

## Goal

The repo is clean for the strip: spec drift fixed, `pnpm check:strip` passes repo-wide (review group reviewed), and the guide for the next fork matches this boilerplate.

## Spec

ENG-561, ENG-562, ENG-540; `docs/new-project.md` §6.

## Files owned

- Modify: `apps/specs/specs/boilerplate/**` (drift items only: withdraw or reword, never renumber), `docs/new-project.md` (rewrite for forking this boilerplate: the keep/remove table lists the modules now present, with chats / photos / safety / moderation / subscriptions as borderline demo modules; examples `acme`/`ACM`), `scripts/strip-terms.mjs` (rewrite for the next fork: terms of the demo modules become the next strip's terms; keep the ALLOW entries that still apply), small leftovers anywhere that `check:strip` names (e.g. `packages/core` `birthday`).

## Steps

1. Merge `origin/plan/bp-1`. Read the Notes of BP-1.22 (spec drift and sweep items from BP-1.2, 1.3, 1.13, 1.24) and BP-1.29.
2. Fix spec drift (analytics rows ENG-15/17/34, SUB-2 / SUB-29 / MOD-67 citations, ADM-40 / ENG-404 demo text, first-name social-handle check vs withdrawn SAF-30..32 and core `text-rules.ts`).
3. `pnpm check:strip --all`: fix or ALLOW (with reason) every hit; review the `review` group.
4. Then rewrite `docs/new-project.md` and `scripts/strip-terms.mjs` for the next fork. Run `pnpm check:strip` one last time with the rewritten list and record the next-fork baseline in Notes (that run is expected to show the demo modules' terms).

Always: commit on `task/bp-1-30` (`docs: <what>`, last line `BP-1.30`), merge `origin/plan/bp-1` before the final gate, push `task/bp-1-30` to origin. No tests.

## Acceptance

- [ ] Step 3 clean before the rewrite; guide and term list match the boilerplate.

## Gates

- [ ] `pnpm gates:spec`, `pnpm gates:docs`, `pnpm lint:names`, `pnpm format:check`, `pnpm task check`.

## Notes

- From BP-1.22: root README.md still describes the dating app: rewrite it for the boilerplate (you own it); drop the SUMMARY.md ALLOW entry in strip-terms.mjs. (from BP-1.22)

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 7m: Next-fork baseline (pnpm check:strip, rewritten list): names 220 hits in 69 files, prefixes 621 in 307, terms 6020 in 594, review 4069 advisory in 576. Tests needed: none. Follow-ups: mobile text-pass/text-like color tokens; stale API http tests are BP-1.23's.
