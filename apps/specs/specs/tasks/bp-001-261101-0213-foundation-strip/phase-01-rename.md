---
title: "BP-1.1 Rename to Boilerplate, product line, strip term list"
id: BP-1.1
kind: phase
plan: BP-1
status: done
area: infra
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 1
finished: "2026-11-01"
---

# BP-1.1 Rename to Boilerplate, product line, strip term list

Plan: [BP-1](./plan)

## Goal

The repo is named Boilerplate everywhere (§3.3), the product line of `CLAUDE.md` / `SUMMARY.md` says what the boilerplate is, the task system uses `BP`, and `scripts/strip-terms.mjs` matches the kept modules with a recorded `pnpm check:strip` baseline (§3.5). Proves the renamed repo still installs, generates and typechecks (§3.4) before any strip.

## Spec

ENG-561, ENG-564; `docs/new-project.md` §3.2, §3.3, §3.4, §3.5.

## Files owned

- Modify: everything listed in §3.3 *Rename* (root `package.json`, `CLAUDE.md`, `AGENTS.md`, `apps/*/CLAUDE.md`, `SUMMARY.md` product paragraph only, `README.md`, docker-compose files, `.env*.example`, `apps/api/internal/config/config.go` defaults, OpenAPI title / `/healthz` service, realtime subprotocol in the 3 places, `apps/mobile` app.json / eas.json / `src/core/brand.ts` / colours, web `brand.name` + css tokens, `packages/email/src/theme.ts`, `.github/workflows/api-image.yml` image name only), `git mv apps/specs/specs/heart-flint apps/specs/specs/boilerplate` + every path to it, `apps/specs/specs/tasks/_index.md` and ENG-533 / ENG-538 `HF-` examples → `BP-`, `scripts/strip-terms.mjs`.
- Do not touch module code, spec rule text (beyond paths/names), web/mobile features.

## Steps

1. Names: display `Boilerplate`, kebab `go-ts-boilerplate`, prefix `BP`, subprotocol `app.realtime.v1` (all three places together), mobile storage prefix `hf.` → `app.`, scheme / bundle id `com.example.boilerplate` (placeholder), DB `go_ts_boilerplate`, containers `go-ts-*` (keep the test-stack ports). Neutral palette: keep the token names, swap brand colours for a neutral slate/indigo; regenerate nothing native.
2. `CLAUDE.md` first line and `SUMMARY.md` product paragraph: "Go + TypeScript boilerplate (API, web, admin, mobile) with auth, realtime, files, notifications, admin console and demo modules (chats, photos, safety, moderation, store subscriptions); being stripped from Heart Flint: BP-1". Full SUMMARY rewrite is BP-1.22.
3. Spec folder move with the perl line of §3.3; `SPEC_DIR` in `scripts/lint-spec.mjs`.
4. `scripts/strip-terms.mjs`: drop the terms and rule prefixes of every module kept (chat/CHA, moderation/MOD, subscriptions/SUB, photos/PHO, safety/SAF — check the real prefixes in the spec front-matter), keep dating terms (profile, discovery, swipe, match, passport, super-like, boost, top picks, icebreaker, calls/LiveKit, promo, invite, referral, gender, interestedIn…). Run `pnpm check:strip` once and paste the hit count per group in Notes.
5. `pnpm run setup` is NOT required; run `pnpm install && pnpm generate && pnpm typecheck:all` to prove the rename (no DB needed).

Always: commit on `task/bp-1-1` as you go (`<area>: <what>`, last line `BP-1.1`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-1` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `pnpm check:strip --group names` passes.
- [ ] Typecheck of the renamed repo green; baseline hit counts per group in Notes.

## Gates

- [ ] `pnpm lint:names`, `pnpm lint:spec`, `pnpm check:docs`, `pnpm format:check`, `pnpm typecheck:all`, `pnpm task check`.

## Notes

- Baseline `pnpm check:strip` (BP-1.1): names 0 (3 ALLOW: product line in `CLAUDE.md`, `SUMMARY.md`, the applied baseline migration), prefixes 921 hits / 434 files, terms 4572 / 614, review 5042 / 630 (advisory).
- Prefixes removed from the failing list: CHA, SAF, MOD, SUB. PRO stays (photo rules live in profile.md; BP-1.3 re-cites them), as do DIS, MAT. Terms added: livekit, faceverify, voice messages, spam classifier.
- Outside "Files owned", touched by the rename sweep (names only): `docs/*`, `packages/email` templates, mobile/web i18n, `scripts/e2e-web/smoke.mjs`, tests with `@hf.test` emails, `mockups/heart-flint-redesign.html` renamed to `boilerplate-redesign.html`. Redis key prefix `hf:` became `app:`.
- `20261031120000_baseline.sql` keeps its `HF-2.1` comment (ENG-400, `check:migrations`); BP-1.13 replaces it.
- `pnpm check:generated` fails on this machine only: `CLAUDE.md` files match a global ignore rule outside the repo. Every other `typecheck:all` step and `pnpm gen:check` pass. `scripts/gen/check.mjs` still names its temp dir `hf-gen-check-`.
- Tests needed: none (rename only).

## Log

- 2026-11-01 todo → done: Renamed to Boilerplate, product line, palette, strip-terms baseline
