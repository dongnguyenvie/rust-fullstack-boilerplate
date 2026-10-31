---
title: "HF-5.6 API: domain events outbox (component/events)"
id: HF-5.6
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: yes
priority: P0
owner: task/hf-5-6
branch: plan/hf-5
blocked_by: [HF-5.2]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 6
started: "2026-10-31"
started_at: "2026-10-31T13:17:20.640Z"
---

# HF-5.6 API: domain events outbox (component/events)

Plan: [HF-5](./plan)

## Goal

Domain events go through `component/events` with a Postgres outbox: written in the publishing
transaction, relayed into one queue job per listener, at least once and once per cluster; every
publisher and listener uses it, and `pnpm gen api:event` writes the new form.

## Spec

ENG-91, ENG-474, ENG-102, ENG-484 as HF-5.1 rewrote them; D5.

## Brainstorm

Before code, write here: the table (`outbox_events`: id, topic, payload jsonb, created_at,
relayed_at, attempts; index on unrelayed), relay cadence (poll interval vs `LISTEN/NOTIFY` wake
up), batch size, ordering per topic (needed or not), retention sweep (`housekeeping` lane), how a
listener is named and registered (`events.Listen(reg, topic, lane, name, handler)`), what happens to
an event with no listener, how memory mode runs the relay in-process, and how tests publish
synchronously. Pick, then record changes to D5 with `pnpm task decide HF-5 "…"`.

## Files owned

- Create: `component/events/` (interface, outbox driver, relay), the migration from `pnpm gen
  api:migration events outbox` (table owned by the component, registered for `check:user-data` as
  `none` if it holds no member id), `internal/testutil/contract/events*`.
- Modify: every publisher and listener: `grep -rn "PubSub.Publish\|Subscribe(" module` (publishers in
  appconfig, auth, matches, moderation, photos, safety, subscriptions, swipes, users; listeners in
  `swipes/module.go`, `discovery/module.go`, `matches/module.go`, `subscriptions/module.go`,
  `safety/module.go`, `chats/biz/lifecycle.go`, `chats/provider/video.go`,
  `profiles/biz/lifecycle.go`, `notifications/biz/triggers.go`, `moderation/biz/screening.go`),
  `internal/platform/deps.go`, `internal/app/deps.go` (one call), `scripts/gen/targets/api.mjs`
  (`apiEvent`, `listenMethod`, `addTopic`; D10 owner until HF-5.9), `notifications/model/events_in.go`
  (re-declared topic strings → owners' port constants, ENG-91).

## Steps

1. Findings (review): memory pub/sub drops on a full 64 buffer (`pubsub/memory/memory.go:72-75`);
   events published after commit are not persisted (`swipe.go:134-139`, `entitlements.go:121`), so
   a crash loses `users.purged` (orphans, ACC-61) or `message.sent` (MAT-61); listeners start in
   every process with `context.Background()` (`matches/module.go:77-82`, `swipes/module.go:66`,
   `safety/module.go:72-88`), not waited on at shutdown.
2. Build the component, convert publishers (inside the tx when there is one, D2) and listeners
   (registered in `Jobs(reg)`; handler thin, calls one use case).
3. Realtime events stay on `component/realtime` (pubsub) unchanged.
4. Update the generator templates (ENG-517) and run `pnpm gen:check`.

## Acceptance

- [ ] No module calls `PubSub.Publish` or `PubSub.Subscribe` (only `component/realtime` does).
- [ ] `pnpm gen api:event <m> <x> --listen <n>` writes the new form (gen:check green).

## Gates

- [ ] `pnpm gates:api`, `pnpm gen:check`. Before done: `git merge plan/hf-5`, run them again.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-6)
