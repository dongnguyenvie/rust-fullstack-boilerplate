---
title: "HF-3.6 Tests: dating modules unit and HTTP tests"
id: HF-3.6
kind: phase
plan: HF-3
status: done
area: test
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-3-6
branch: plan/hf-2
blocked_by: [HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5, HF-3.7, HF-3.8, HF-3.9]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 6
started: "2026-10-31"
rerun: yes
finished: "2026-10-31"
---

# HF-3.6 Tests: dating modules unit and HTTP tests

Plan: [HF-3](./plan)

## Goal

The dating modules have tests for their rules and main flows; every bug found is a fix phase.

## Spec

`profile.md`, `discovery.md`, `matching.md`, `chat.md`, `safety.md`, `moderation.md`,
`subscriptions.md`.

## Files owned

- Create: `apps/api/module/{profiles,photos,discovery,swipes,matches,chats,realtime,moderation,safety,subscriptions}/**/*_test.go`.
  Implementation code: never; each bug becomes
  `pnpm task fix HF-3.6 "<wrong behaviour>" --area api --test "<command>"`.

## Steps

1. Biz unit tests with fakes: deck filters and cursors, swipe quotas and rewind, mutual like →
   match exactly once under concurrency, unmatch effects, chat block effects, classifier,
   ban / appeal flow, store notification idempotency, entitlement expiry.
2. HTTP tests against the dev Postgres (as HF-2.7): two members match and exchange a message;
   the realtime socket receives the match and message events.
3. `go test -race ./...`.

## Acceptance

- [ ] `go test -race ./...` passes, or every failure has a fix phase.

## Gates

- [ ] The gates of HF-2, then `go test -race ./...`.

## Notes

- Test stack (coordinator): never touch other projects' containers (laradock holds 5432 / 6379;
  heart-flint-platform owns the `heart-flint-*` container names). Use a throwaway stack named
  `go-ts-test-*` on free ports: Postgres `postgres:16-alpine` on 55432, MinIO on 59000 / 59001
  (bucket created with `mc`), Mailpit on 51025 / 58025; memory drivers, so no Redis. HF-2.7 writes
  `apps/api/scripts/test-stack.sh` (up / down / env) and `apps/api/.env.test.example`; later test
  phases reuse them. Stop the stack at the end (`down`), volumes included.

- From HF-3.5 (coordinator), verify against the spec and turn differences into fix phases: no OCSP revocation check on the App Store JWS chain; ACTIVE_SUBSCRIPTIONS now ranks PLATINUM above GOLD (NestJS ranked only GOLD and PLUS); promo code audit rows are written outside the promo transaction.

- From HF-3.1 (coordinator): cross-module writes are no longer one transaction (pause / resume
  through `Members.TransitionStatus` then `profiles.paused_at`; `files.Attach` / `Release` outside the
  photo lock). Test the failure paths; a lost update or orphan is a fix phase.

## Log

- 2026-10-31 waiting for HF-3.7 too
- 2026-10-31 waiting for HF-3.8 too
- 2026-10-31 todo → in-progress (task/hf-3-6)
- 2026-10-31 in-progress → blocked (task/hf-3-6): waiting for HF-3.9
- 2026-10-31 tests written: swipes, matches, subscriptions, classifier, profile text (unit); dating, moderation HTTP (apps/api/internal/app). Verified against spec, no fix needed: no OCSP check (neither spec nor NestJS has one), Platinum above Gold in ACTIVE_SUBSCRIPTIONS (SUB-5), promo create / toggle audited in the transaction. Failing: HF-3.9 (deck). Also failing, not from this phase: module/admin/biz TestAccountChangeFailsWhenAuditCannotBeWritten (HF-2).
- 2026-10-31 blocked → in-progress (task/hf-3-6)
- 2026-10-31 in-progress → done (task/hf-3-6): Rerun green: deck HTTP tests (eligibility, age, widening, exclusions, distance, passport, inactive, paging and cursors, super like lead, explore themes, top picks) plus swipes, matches, subscriptions, classifier, profile text, moderation; go test -race ./... and test:http pass
