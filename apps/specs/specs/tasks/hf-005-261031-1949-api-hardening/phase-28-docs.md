---
title: "HF-5.28 Docs: Go boilerplate docs after the hardening"
id: HF-5.28
kind: phase
plan: HF-5
status: done
area: docs
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-28
branch: plan/hf-5
blocked_by: [HF-5.27, HF-5.10, HF-5.11, HF-5.5]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 28
started: "2026-10-31"
finished: "2026-10-31"
minutes: 4
---

# HF-5.28 Docs: Go boilerplate docs after the hardening

Plan: [HF-5](./plan)

## Goal

Every doc that names the API's structure, drivers, deploy, events or generators matches the code
after this plan, and cites rule IDs instead of restating them (ENG-536).

## Spec

ENG-536 and every rule HF-5.1 changed.

## Files owned

- Modify: `docs/api-architecture.md` (layers, the D8 shape, transactions, events and outbox,
  drivers and *Add a Redis driver* becomes *Redis drivers and deploy modes*, realtime close codes),
  `docs/codebase-summary.md`, `docs/workflow.md` (gates), `docs/new-project.md`, `apps/api/CLAUDE.md`,
  `apps/api/README.md` (commands, `DEPLOY_MODE`, running api + worker on Redis), `apps/api/.env.example`
  comments (one pass for order and wording), `docker-compose.dev.yml` / `docker-compose.full-dev-deploy.yaml`
  comments, `CLAUDE.md` / `AGENTS.md` root only if an index line is stale, `docs/web-architecture.md`
  and `docs/mobile-architecture.md` realtime sections.

## Steps

1. `grep -rn "memory driver\|Redis drivers to come\|is not read yet\|PubSub.Publish\|Option func\|WithTx\|gen:operations"
   docs apps/*/CLAUDE.md apps/api/README.md docker-compose*` and fix every stale line.
2. Stale items already known: `apps/api/CLAUDE.md` says matches has no `// gen:operations` marker
   (it has one); `noop.go` header claims TODOs; `docker-compose.dev.yml:1-2` says Redis is not read.
3. `pnpm check:docs` (doc anchors and commands) green.

## Acceptance

- [ ] A newcomer can add a module, an operation, a job, an event and a Redis deploy from the docs
      alone, each step naming an existing command.

## Gates

- [ ] `pnpm gates:docs`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.2: docs/api-architecture.md must describe the transaction carrier (dbtx.Conn / dbtx.Run / InTx / dbtx.AfterCommit, savepoints, the check:structure rule ENG-489). (from HF-5.2)
- ENG-576 / ENG-75: document the throwaway JWT pair outside production (HF-5.7 decision) and the openssl commands of apps/api/.env.example; apps/api/scripts/test-stack.sh still uses the old sample pair (allowed outside production). (from HF-5.7)
- From HF-5.8: document PUBLIC_API_DOCS, APP_STORE_ACCEPT_SANDBOX, REALTIME_MAX_SOCKETS_PER_MEMBER (per process), the 30 s per-ping token recheck and the close codes in docs/api-architecture.md realtime and the web/mobile architecture docs. (from HF-5.8)
- From HF-5.5: docs/api-architecture.md:136 still lists REDIS_HOST/REDIS_PASSWORD/REDIS_DB/REDIS_QUEUE_DB (only REDIS_URL and REDIS_KEY_PREFIX exist). Document DEPLOY_MODE, queueredis.Options (concurrency 4, poll 1s, shutdown wait = SHUTDOWN_TIMEOUT_MS), the asynq queue name <REDIS_KEY_PREFIX>jobs, no @every schedules on redis, CRON_TZ=UTC default, the compose api --worker=false + worker example. (from HF-5.5)
- From HF-5.6: docs/api-architecture.md Domain events (~line 215) still says pubsub; describe component/events, Listen[T], lanes, relay (poll 1s + wake-up, SKIP LOCKED, batch 100), retention sweep, no ordering, and the rolling-deploy caveat (an old worker's relay does not know a new listener). (from HF-5.6)
- From HF-5.9: apps/api/CLAUDE.md How to work here still says // gen:operations in transport/http/http.go (now routes.go, plus // gen:store in biz/deps.go); docs/api-architecture.md walks the old matches (Matches, Reader, WithProviders): rewrite on the new matches. ENG-480 says table_debt; the folder is tabledebt/ (no _ in directory names). (from HF-5.9)
- From HF-5.23: MOD-34 in moderation.md does not list content:clear as the permission of CLEAR_CONTENT (the code now gates it so); fix the rule text. (from HF-5.23)
- Done: `docs/api-architecture.md` rewritten on the D8 shape (Providers/`provide`, transactions, Redis drivers and deploy modes, outbox events, close codes, runtime and production refusals, matches as reference, a Redis deploy walkthrough); `apps/api/CLAUDE.md`, `README.md`, `.env.example` (order, hardening block folded in), `docker-compose.dev.yml`, `new-project.md`, `workflow.md`, `codebase-summary.md`, web/mobile realtime close handling. Spec fixes: ENG-480 (no debt list), ENG-570 (adapters file), ENG-575 (`/v1/webhooks/*` and `/v1/email/events*`, `/readyz` outside the contract), ENG-576 (throwaway JWT pair), MOD-34 (`content:clear`).
- Not done (outside Files owned): `apps/api/scripts/test-stack.sh` still sets the old sample JWT pair (allowed outside production); `apps/api/internal/app/deck_http_test.go:148` cites DIS-6, which `lint:spec` reports as an undefined ID (exit 0, test file of HF-5.29); the export file types are still the providers' `biz` aliases (HF-5.9 / HF-5.21 notes, moving them to each port is open); sign-in copy for IDENTITY_IN_USE is HF-5.30 / HF-5.31.
- repo-skills: the brief says checks are "all of `pnpm gates:docs`"; `lint:spec` exits 0 while printing a citation of an undefined ID, so a reader cannot tell a pass from a warning without the exit code.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-28)
- 2026-10-31 in-progress → done (task/hf-5-28) in 4m: Docs after the hardening: api-architecture rewritten (Providers, dbtx, Redis deploy modes, outbox, close codes, runtime), api CLAUDE/README/.env.example/compose, new-project, workflow, web/mobile realtime; spec fixes ENG-480/570/575/576, MOD-34
