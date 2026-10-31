---
title: "BP-1.29 Generators: targets on kept modules, gen:check green"
id: BP-1.29
kind: phase
plan: BP-1
status: done
area: infra
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-29
blocked_by: [BP-1.21]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 29
started: "2026-11-01"
finished: "2026-11-01"
minutes: 2
---

# BP-1.29 Generators: targets on kept modules, gen:check green

Plan: [BP-1](./plan)

## Goal

`pnpm gates:infra` is green on `plan/bp-1` except `check:migrations` (plan decision): the generator targets no longer name removed modules, and `pnpm gen:check` passes including the api format step on generated samples.

## Spec

ENG-510..517; `docs/new-project.md` pitfall 7.

## Files owned

- Modify: `scripts/gen/**` (targets `*.mjs` that still name `module/matches`, `promo-codes`, other removed modules; templates whose output fails `gofmt` / prettier in `gen:check`), `scripts/strip-terms.mjs` ALLOW only with a reason.
- Not owned: module code, docs (BP-1.22).

## Steps

1. Merge `origin/plan/bp-1`; read BP-1.21 Notes (phase-21-infra.md).
2. `pnpm check:strip scripts` → point every example / default at kept modules (`users`, `support`, `chats`).
3. `pnpm gen:check`: fix the template (not the sample output) that fails the api format step; re-run until all pass.
4. Run `pnpm gates:infra`; paste the result in Notes (only `check:migrations` may stay red).

Always: commit on `task/bp-1-29` (`infra: <what>`, last line `BP-1.29`), merge `origin/plan/bp-1` before the final gate, push `task/bp-1-29` to origin. No tests.

## Acceptance

- [ ] `gen:check` all pass; no strip hits in `scripts/`.

## Gates

- [ ] `pnpm gates:infra`, `pnpm check:strip scripts`.

## Notes

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 2m: Generator examples/defaults/messages now name kept modules (chats, support-tickets); no strip hits in scripts/. gates:infra: gen:check 97/98 (only api migrations red, baseline.sql changed, plan decision), lint:names, format:check, task check ok. Go here is 1.25.5 (toolchain auto). Tests needed: none.
