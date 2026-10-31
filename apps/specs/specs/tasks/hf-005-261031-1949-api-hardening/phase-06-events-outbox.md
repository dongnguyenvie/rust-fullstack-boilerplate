---
title: "HF-5.6 API: domain events outbox (component/events)"
id: HF-5.6
kind: phase
plan: HF-5
status: done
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
finished: "2026-10-31"
minutes: 29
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

**Registering a listener** (the relay must know, per topic, which jobs to enqueue):

- (a) A method on the component, `d.Events.Listen(reg, lane, topic, h)`: the route table lives in
  the outbox. But `Jobs` also runs in the OpenAPI dump (`internal/app/http.go` passes `noJobs{}`)
  where there is no database, so `Deps.Events` would need a stand-in there, and every module keeps
  the component on its struct only to register.
- (b) A package function over the registry, `events.Listen(reg, lane, topic, h)`: it registers the
  job `<lane>.on-<topic-kebab>` on `reg` and, when `reg` is also an `events.Router`, records the
  route. `internal/app` hands `Jobs` the queue wrapped with the outbox's router (and the relay's
  start / close, so the relay runs exactly where the workers run, ENG-488). Any other registry
  (the dump, a test) just gets the job. Typed: `Listen[T]` decodes the payload into `T` and a
  malformed one is `queue.Permanent`.
- (c) A static topic → listener list in `internal/app`: one more file every event edits, and it
  drifts from what `Jobs` registers.

Chosen **(b)**. The job name is derived from lane and topic (ENG-102), so there is no `name`
argument; a second listener of one lane on one topic panics at boot (the queue refuses a duplicate
job name).

**Waking the relay**: (a) poll only (1 s): simple, up to 1 s late everywhere; (b) `LISTEN/NOTIFY`
on a dedicated pgx connection: instant across processes, but a held connection out of the pool
and reconnect handling; (c) poll every second plus an in-process wake-up that `Publish` registers
with `dbtx.AfterCommit`: instant in `single` mode, at most 1 s late in `cluster` (the publisher is an
API process, the relay a worker). Chosen **(c)**; (b) can come later without changing callers.

**Details chosen**:

- Table `outbox_events` (owned by the component, `none` in the member-data registry since no
  column is a member id): `id uuid` primary key (made in Go), `topic text`, `payload jsonb`,
  `created_at`, `relayed_at` null until relayed, `attempts int`, `last_error text`; a partial
  index on `(created_at, id) WHERE relayed_at IS NULL` for the claim and one on `relayed_at WHERE
  relayed_at IS NOT NULL` for the sweep.
- Relay: one transaction per batch of 100 rows, `ORDER BY created_at, id … FOR UPDATE SKIP
  LOCKED`; each row's listeners are enqueued with id `<lane>:on:<eventId>` and the row is marked
  relayed in that transaction; a row whose enqueue failed gets `attempts + 1` and `last_error`,
  stays unrelayed and is retried next tick (logged at `ERROR`). A full batch loops at once, a short
  one waits for the next tick or wake-up.
- Ordering: none promised, even per topic (jobs run concurrently and retry); listeners are
  idempotent and order-tolerant (ENG-474). The claim order only keeps the oldest first.
- Event with no listener: marked relayed, nothing enqueued (logged at `DEBUG`).
- Retention: `housekeeping.events-outbox-sweep` (schedule `housekeeping-events-outbox-sweep`,
  04:40 UTC daily, registered by the wiring, not a module) deletes relayed rows older than 7 days,
  at most 10 000 a run; unrelayed rows are never deleted. Payloads carry member ids, so purged ids
  linger at most 7 days in relayed rows.
- Memory mode: the outbox is always Postgres (it has to join the transaction); with
  `QUEUE_DRIVER=memory` the relay enqueues into the in-process queue in the one `single` process,
  so a relayed event whose job had not run is lost on a crash (the memory queue's own limit); an
  unrelayed event never is.
- Tests: `component/events/memory` records what was published (`Published(topic)`) and relays into
  any `queue.Enqueuer`, so a unit test asserts publications synchronously without Postgres; the
  contract suite `internal/testutil/contract/events.go` runs on both drivers.
- Publishers: `Publish(ctx, topic, payload any) error` marshals the payload itself (no per-module
  `publish` helper, D8). A publish inside a transaction returns its error so the change rolls back
  (D2); a use case that writes and publishes is put in one transaction where its store has `InTx`
  (swipes, matches, users purge); a publish alone returns its error to the caller (a job retries,
  a request answers 5xx).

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

- Shipped: `component/events` (interface, `Listen`, relay, `postgres/` outbox, `memory/` for
  tests), migration `20261031132448_events_outbox.sql`, `internal/app/events.go` (+ one call in
  `deps.go` `Build`), `platform.Deps.Events`, `contract.Events` (+ driver test files, not run here:
  HF-5.29). Every publisher and listener converted, plus `module/realtime/listener.go` (HF-5.8,
  on the coordinator's request: lane `realtime`, `Hub.CloseUser` keeps its pubsub broadcast). No
  module imports `component/pubsub` any more. D5 refinements recorded in the plan's Decisions.
- Publishes in the change's transaction: swipes (liked, superLiked, rewound), matches (created
  inside the swipe transaction, unmatched, extended), users (deleted, restored, purged,
  onboarded), subscriptions (started / ended: `afterChange` now runs in the transaction and
  returns its error), safety (all four), chats (messageSent, photoPending, sentAnyway,
  callRinging, callMissed), moderation (all four). Still alone, right after the change, returning
  the error: auth `signedOut` / `signedOutEverywhere` (auth store has no `InTx`; HF-5.12),
  `auth.signedUp` (logged, not returned, so a sign-in never fails on it; HF-5.12), chats
  `spamSuspected` (no row, a cache marker), photos `photoUploaded` / `videoUploaded`: photos'
  `Locked(fn func(tx Store))` is still a store bound to its transaction (D2 / ENG-489 gap HF-5.2
  left), so its ctx cannot carry the outbox insert; HF-5.18 moves it to `dbtx` and the publish
  inside (moderation's screening sweep heals a lost upload event meanwhile).
- Outside "Files owned", needed for the above: `InTx` added to the matches, users and chats stores;
  new `port/events.go` in auth, users, matches, chats, swipes (topic re-exports, ENG-475), and the
  mirrored topic strings removed from the listeners' models (matches, swipes, discovery,
  subscriptions, safety, chats, profiles, moderation, notifications); `module/users/registry.go`
  (`outbox_events` None); `scripts/gen/index.mjs` (the `api:event` help text); the five
  `*_test.go` files that built a memory pub/sub now use `component/events/memory`.
- For later phases: `docs/api-architecture.md` (*Domain events*, ~line 215) still describes events
  on `pubsub` (HF-5.28). Listeners run in no promised order: chats `OnMatchCreated` could open a
  conversation for a match whose `unmatched` job ran first (HF-5.17: check the match is active).
  notifications `OnSuperLiked` counts the pair in the cache before enqueueing, so a retry after a
  failed enqueue skips the push (HF-5.24). In a rolling deploy an old worker's relay does not know
  a listener added by the new code, so that listener misses events relayed meanwhile (HF-5.28,
  deploy notes).
## Log

- 2026-10-31 todo → in-progress (task/hf-5-6)
- 2026-10-31 in-progress → done (task/hf-5-6) in 29m: component/events (Postgres outbox, relay in the worker role, memory driver, contract suite), outbox_events migration, every publisher and listener converted (realtime included), owners' ports re-export topics, api:event writes the outbox form; gates:api and gen:check green
