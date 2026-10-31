---
title: "HF-5.28 Docs: Go boilerplate docs after the hardening"
id: HF-5.28
kind: phase
plan: HF-5
status: in-progress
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
started_at: "2026-10-31T15:32:18.008Z"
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

## Log

- 2026-10-31 todo → in-progress (task/hf-5-28)
