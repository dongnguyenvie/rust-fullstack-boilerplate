---
title: "HF-5 API hardening: transactions, runtime, security, Redis drivers, outbox, one module convention"
id: HF-5
kind: plan
priority: P0
owner:
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
mode: coordinated
planBranch: plan/hf-5
created: 2026-10-31
order: 5
updated: "2026-10-31"
---

# HF-5 API hardening: transactions, runtime, security, Redis drivers, outbox, one module convention

## Overview

A review of `apps/api` on 2026-10-31 (static reads of infra, modules and security plus a load
benchmark) found that the Go API passes every gate but freezes its DB pool when matches burst, runs
on one replica only (memory cache, pub/sub and queue), loses events and jobs on restart, has two
High security gaps, and that modules follow four constructor styles and two shapes, so the
generators do not produce the reference module. This plan fixes all of it, adds Redis drivers, and
leaves one module convention that `pnpm gen` writes and the gates check, so the repo is a
boilerplate later products can fork.

## Spec

Engineering rules in `apps/specs/specs/heart-flint/engineering.md`: *Realtime* ENG-36..39, *API
rate limits* ENG-81, *API runtime conventions* ENG-91, ENG-102, ENG-103, *API structure*
ENG-470..488, ENG-567, ENG-569..571, *Generators* ENG-510..517, *API module conventions*
ENG-350..356. Behaviour none of them describes yet (one transaction key, deploy modes, the outbox,
realtime close codes, timeouts and readiness, the production refusals, the constructor style) is
written by HF-5.1 before any code.

## Design

Architecture map: `docs/api-architecture.md`. Existing tools this plan extends (never a second
copy): the generators `scripts/gen/targets/api.mjs` (`api:module`, `api:operation`, `api:job`,
`api:event`, `api:component`, `api:migration`) with `scripts/gen/lib/*` and the self-check
`scripts/gen/check.mjs` (`pnpm gen:check`); the gates `apps/api/tools/check*` with their shared
`apps/api/tools/internal`; the throwaway test stack `apps/api/scripts/test-stack.sh`; the shared
driver contract suites `apps/api/internal/testutil/contract`.

1. **Transactions**: three mechanisms today (`common/dbtx`, `discoveryport.WithTx/TxFrom`, a
   store bound to a tx object). The benchmark freeze comes from a store that ignores the tx in ctx
   (`module/safety/storage/gorm.go:64` asks the pool for a second connection inside the swipe
   transaction). Chosen: `common/dbtx` only, checked by `check:structure`.
2. **Scale**: Redis drivers behind the existing component interfaces (`pnpm gen api:component
   <name> redis`), deploy modes (`single` / `cluster`), schedules once per tick across processes.
   Options for the queue: (a) asynq on Redis, mature, retries, delays, unique ids, inspector for
   cancel; (b) our own Redis streams queue, full control, much code; (c) River on Postgres,
   transactional enqueue, but the owner asked for Redis. Chosen: (a).
3. **Events**: options: (a) Redis pub/sub broadcast, every replica's listener runs every event
   (N times); (b) Redis streams consumer groups, once per cluster but lost when published outside a
   committed transaction; (c) a Postgres outbox written in the transaction, relayed into one queue
   job per listener. Chosen: (c); pub/sub stays for realtime fan-out only.
4. **Module convention**: one constructor (`New(d, Providers{…})`), one shape that `api:module`
   writes, wire types in `transport/http`, shared helpers in `common/`, and a table-ownership check
   in `check:structure` whose per-module debt files disappear module by module and is deleted in HF-5.27.

## Sizing

| Unit | Size | Phase |
|---|---|---|
| Spec rules for everything below | M | 5.1 |
| One transaction key across ~10 stores + gate rule | M, cross-module | 5.2 |
| Runtime: server timeouts, request deadline, statement timeout, pool, readiness, drains | M | 5.3 |
| Redis cache + pub/sub drivers + contract suites | M | 5.4 |
| Redis queue driver (asynq) + schedules once per tick + deploy modes | L | 5.5 |
| Outbox component + relay + converting ~9 publishers and ~10 listeners + generator templates | L | 5.6 |
| Security auth/admin (JWT sample key, token status, lockout, TOTP replay, OTP kind, JWKS, Facebook) | M | 5.7 |
| Security realtime/config/uploads/store (close on revoke, caps, refusals, proxy hops) | M | 5.8 |
| Convention foundation: common helpers, generator templates, matches rewritten, ownership gate | L | 5.9 |
| Web / mobile realtime close handling | S each | 5.10, 5.11 |
| Modules to the convention: auth 2.9k, users 4.5k, profiles 3.1k, discovery 2.3k (+deck perf), swipes 1.6k, chats 4.8k, photos 1.8k, files+support 1.9k, appconfig+realtime 1.2k, safety 2.1k, moderation 5.5k (two parts), notifications 3.2k, subscriptions 3.2k, admin 2.7k | S–L | 5.12..5.26 |
| Wiring cleanup, debt list deleted | M | 5.27 |
| Docs | M | 5.28 |
| Tests incl. Redis contracts, multi-replica and the benchmark rerun | L | 5.29 |

Waves (3–4 workers): W1 5.1 · W2 5.2, 5.3, 5.4 · W3 5.5, 5.6, 5.7, 5.8 · W4 5.9, 5.10, 5.11 ·
W5..W8 the module phases (auth → users and safety → moderation 1 → moderation 2 are chains) · 5.27 ·
5.28 · 5.29. The chain is deeper than four waves because the spec and the convention foundation
must land before 14 module phases; inside each wave the phases own disjoint files.

## Decisions

- **D1 Scope** (owner, 2026-10-31: "fix all", Redis option, one convention across modules, fix the
  docs, Orca orchestration): every finding of the review is fixed in `heart-flint-boilerplate-2`.
  The product stays. The OpenAPI contract stays identical (ENG-572) except where a phase says so.
  Out: moving dating columns off `users`, splitting the baseline migration.
- **D2 Transactions**: `common/dbtx` is the only transaction carrier. A store never takes a
  tx-bound copy of itself (`Tx(fn func(Store))` goes); a use case runs `store.InTx(ctx, func(ctx)
  error)` which is `dbtx.Run`, every storage query starts from `dbtx.Conn(ctx, s.db)`, and calls
  to another module inside the transaction pass that ctx, so they join it. `discoveryport.WithTx`
  / `TxFrom` are deleted. Work after commit runs on `context.WithoutCancel(ctx)` (`dbtx.AfterCommit`).
  `check:structure` fails on `.WithContext(` / `.Transaction(` on a `*gorm.DB` field in
  `module/*/storage` outside `dbtx`.
- **D3 Deploy modes**: `DEPLOY_MODE=single|cluster`, default `single`. `single`: memory drivers
  allowed, one `cmd/api` runs HTTP, workers and schedules (ENG-488 as today); with
  `APP_ENV=production` boot logs one warning that it must be one replica. `cluster`:
  `CACHE_DRIVER`, `PUBSUB_DRIVER` and `QUEUE_DRIVER` must be `redis` and `REDIS_URL` is required;
  `cmd/api --worker=false` plus `cmd/worker`. `--worker=false` with `QUEUE_DRIVER=memory` refuses
  to boot.
- **D4 Redis libraries**: `github.com/redis/go-redis/v9` for cache and pub/sub;
  `github.com/hibiken/asynq` for the queue; exact latest versions in `go.mod` (ENG-534). Schedules:
  the driver keeps its cron in every worker process and claims each tick with `SET NX
  queue:schedule:<id>:<tickUnix>` (TTL a day) before enqueueing under id
  `schedule:<id>:<tickUnix>`, so a tick fires once across processes; modules do not change
  (ENG-103). If asynq cannot meet ENG-484 (an id of a finished or failed job is reusable), HF-5.5
  records the workaround with `pnpm task decide`.
- **D5 Outbox**: domain events (ENG-91, ENG-474) move from `pubsub` to a new `component/events`:
  `Publish(ctx, topic, payload)` inserts into `outbox_events` inside the transaction ctx carries
  (D2), or alone; a relay in the worker role claims rows with `FOR UPDATE SKIP LOCKED` in batches
  and enqueues one job per registered listener, named `<lane>.on-<topic-kebab>` on the listener's
  lane with id `<lane>:on:<eventId>`; listeners register in `Jobs(reg)` and are idempotent.
  Delivery is at least once and once per cluster. `pubsub` keeps realtime fan-out only (ENG-36).
  HF-5.6 brainstorms the details and records changes with `pnpm task decide`.
- **D6 Realtime close codes**: `1001` on shutdown (the hub waits for its sockets up to the
  shutdown deadline), `4001` session ended (sign-out, revocation, ban, suspension, expired token:
  the client refreshes or signs out, never reconnects blindly), `4008` too slow (a dropped slow
  reader: reconnect and refetch), `4029` too many sockets for the member
  (`REALTIME_MAX_SOCKETS_PER_MEMBER`, default 10). HF-5.1 writes them into ENG-37.
- **D7 Constructor**: every module is `New(d platform.Deps, p Providers) *Module` (or `New(d)`
  when it needs no other module); `Providers` in `module.go` names each consumer interface as a
  field; no `Option` funcs, no positional providers. `internal/app` checks every `Providers` value
  at boot and fails naming a nil field (`internal/app/providers.go`); ENG-571's "a missing
  dependency is a compile error" becomes this boot check.
- **D8 Module shape** (what `pnpm gen api:module` writes and `matches` shows): `module.go`;
  `model/` with one file per entity, `errors.go`, `events.go`, `jobs.go`, `constants.go`; `biz/`
  with `deps.go` (the `Deps` struct: components and providers) and one file per use case, at most
  about 300 lines (ENG-481), each declaring the interfaces it needs; `storage/` with `store.go`
  (`Store`, `New`, `InTx`) and one file per table or interface; `transport/http/` with
  `routes.go`, `schemas.go` (wire structs several operations share), one file per operation
  (ENG-355) and the biz → wire mapping there (ENG-352); `port/port.go`. Shared helpers in
  `common/`: `common/httpx` (`Output[T]`, `Wrap`, `MemberID(ctx)`), `dbtx.First[T]`; no
  per-module copies of `output`, `wrap`, `member`, `first` or `publish`.
- **D9 Module phase checklist** (HF-5.12..5.26, and what HF-5.9 does to `matches`):
  1. Before the first edit: `pnpm --filter api openapi && cp apps/api/openapi.yaml
     /tmp/<phase>-before.yaml`; at the end the regenerated file is identical (`diff` empty).
  2. Constructor D7; shape D8, one operation per file plus `routes.go`; wire structs moved from
     `biz` / `model` to `transport/http` with mappers, keeping every schema name.
  3. Delete the module's copies of the helpers for the `common/` ones.
  4. Delete the module's debt file `apps/api/tools/checkstructure/table_debt/<module>.txt`: each read of
     another module's table becomes a batch call through an interface the module declares
     (ENG-473, ENG-567). The provider's answer goes into NEW files in the provider
     (`biz/<consumer>_reads.go`, `storage/<consumer>_reads.go`, `port/<consumer>_reads.go`) and the
     adapter into `internal/app/adapters_<consumer>.go`; existing files of other modules are not
     edited.
  5. Fix the module's own findings listed in the phase file.
  6. Gates: `pnpm gates:api`.
- **D10 Files several phases touch**: `apps/specs/specs/heart-flint/engineering.md` is HF-5.1's
  (later phases only edit a rule they own after `pnpm task decide`); `internal/config/config.go`
  and `internal/app/deps.go` are HF-5.3's, the others add their own file (`internal/config/redis.go`,
  `deploy.go`, `security.go`, `internal/app/drivers.go`) and one call line; `.env.example` and
  `docker-compose.dev.yml` take additive blocks; `internal/app/modules.go` is the one module list
  (ENG-571): each module phase edits only its own line(s), and the coordinator resolves line
  conflicts there by keeping both sides; `go.mod` / `go.sum` conflicts are resolved with
  `go mod tidy`; `scripts/gen/targets/api.mjs` is HF-5.6's (event and job templates) then HF-5.9's.
- **D11 Git**: plan branch `plan/hf-5` on `origin` (go-ts-boilerplate), one worktree per phase,
  one pull request to `master` at the end. The coordinator logs repo-skills issues in
  `packages/repo-skills/IMPROVEMENTS.md`.
- 2026-10-31 ENG-575 request deadline skips /v1/realtime, /v1/webhooks/* and the email provider webhooks /v1/email/events* (mounted outside /webhooks/); /readyz is a plain Gin route outside the OpenAPI contract. HF-5.28 widens ENG-575's webhook wording and documents /readyz.
- 2026-10-31 HF-5.7: outside production, JWT_PRIVATE_KEY and JWT_PUBLIC_KEY both empty make a throwaway RSA pair at boot (internal/config/security.go), so a fresh clone boots with the empty .env.example (ENG-75, ENG-576); access tokens end at restart and processes that must share tokens set a pair. HF-5.28 writes it into ENG-576.
- 2026-10-31 HF-5.5 (D4, ENG-484): asynq refuses an enqueue whose TaskID still names a completed or archived (dead) task, so the redis queue driver on ErrTaskIDConflict reads the task with the inspector: pending / scheduled / retry / active is left alone, completed / archived is deleted and the enqueue retried once. asynq keeps delays and retries in whole seconds, so the queue contract suite takes a resolution (contract.QueueWithResolution, 1s for redis). A job cut off by Close at the shutdown deadline is retried without spending an attempt (asynq IsFailure), except on its last attempt, where asynq archives it.
- 2026-10-31 HF-5.6 (D5, ENG-91, ENG-474): component/events is Publish(ctx, topic, payload any) error (platform.Deps.Events; the component marshals, no per-module publish helper) and events.Listen[T](reg, lane, topic, handler) in Jobs, which registers the job <lane>.on-<topic-kebab> and routes it when reg is an events.Router (internal/app/events.go wraps the queue and starts the relay with the workers; the relay closes in Runtime.Close after the queue drained). Listener lanes are the module folder (model.Lane). Relay: poll 1 s plus an in-process wake-up after a publishing commit, batches of 100 with FOR UPDATE SKIP LOCKED; an event with no listener is marked relayed; a failed enqueue leaves the row (attempts, last_error). No order is promised, even per topic. Retention: housekeeping.events-outbox-sweep (schedule housekeeping-events-outbox-sweep, 04:40 UTC) deletes relayed rows older than 7 days, 10 000 a run. outbox_events is a component table, None in the member-data registry. Listeners take topics from the publisher's port (port/events.go), never a mirrored string; a converted listener still decodes into its own struct of the fields it reads, and api:event also re-exports the payload type there. Tests use component/events/memory (Published(topic)); the contract suite is contract.Events.
- 2026-10-31 HF-5.9 (D7, D8, ENG-350, ENG-355, ENG-571) the module convention as module/matches and pnpm gen api:module write it. biz: a use case is a struct <UseCase> with New<UseCase>(store <UseCase>Store, d Deps) and Run (port-facing ones keep the method names of the interface they implement, e.g. CreateMatch implements swipes port.Matcher); its <UseCase>Store interface sits in its file and is embedded in biz.Store (biz/deps.go, marker // gen:store); the interface it asks of another module sits in the file of the use case that uses it; shared steps are an unexported helper (reader) or a shared use case (EndMatch), never two use cases calling each other; biz has no json tags (cursors encode untagged fields; another module's port DTO such as PublicProfile may appear in biz types). module.go: Providers has one field per provider interface (one adapter may fill two fields), New copies them into biz.Deps; Module{store, deps, guards}; internal/app wires it as x.New(d, provide("x", x.Providers{…})) (internal/app/providers.go fails the boot on a nil field). transport/http: routes.go (Handler{Store biz.Store, Deps biz.Deps, Guards} and Register calling h.register<Op>(api), marker // gen:operations), schemas.go (wire structs several operations share, each with its <x>Of mapper), <operation_snake>.go (its input, its own wire structs, mapper, register<Op> building its use case from h.Store/h.Deps), realtime frames in realtime.go behind a biz-declared Announcer; handlers use common/httpx (Output[T], Wrap, MemberID). model: <entity>.go, errors.go (package doc), events.go, jobs.go (Lane, job names, payloads, Schedule<Job> names), constants.go. storage: store.go (Store, New, InTx) and <table>.go. port/port.go holds every adapter other modules use (Adapter, Deck, Metrics, Section). api:job writes biz/<job_snake>.go (use case <Job>), api:event writes no publish helper (u.d.Events.Publish), api:operation refuses a module not yet converted.
- 2026-10-31 HF-5.9 (D9.4, ENG-480, ENG-567) table debt: the folder is apps/api/tools/checkstructure/tabledebt/<module>.txt (not table_debt: directory names have no _ under apps/api; HF-5.28 fixes ENG-480's text), one table per line, # comments; a line nothing needs any more fails (delete it, the file once empty). A table two modules map is debt of every mapper but its owner: users -> users; sessions, identities, consents -> auth; reports, user_flags, report_snapshots -> safety. A provider exposes its reads from a new module-root file <consumer>_reads.go (func (m *Module) MatchesReads()) next to port/storage/biz <consumer>_reads.go, since its module.go is not edited; a provider built after the consumer is late-bound through a holder in internal/app/adapters_<consumer>.go that modules.go fills with one line once the provider is built.
- 2026-10-31 HF-5.12 auth: tables sessions, identities, consents belong to auth, users to users (as HF-5.9 recorded); auth reads and writes the users row only through usersport.AuthReads (Find, Create, SetName, TouchLastActive with the SQL window guard, ENG-575), a new users/{port,biz,storage}/auth_reads.go plus users/auth_reads.go, late-bound in internal/app/adapters_auth.go because users takes auth's Accounts. auth's port.Accounts adapter is module/auth/accounts.go, not port/port.go: biz imports port for its DTOs (AuthPayload, DeviceInput, which users also puts on the wire), so port cannot import biz. Auth's OkOutput keeps an unnamed Body struct so it shares the OkOutputBody schema with the users acknowledgement (contract identical, D9.1).
- 2026-10-31 HF-5.17 (ENG-350, ENG-351) module vendor drivers: one package per vendor role at the module root, module/<m>/<role>/ (as auth/idp, users/geocoding, profiles/spotify), holding each vendor's driver and the dev stub, behind the interface the module's biz declares; never a provider/ grab-bag folder. chats: chats/gifs (Giphy, Stub), chats/video (LiveKit, Stub), chats/classifier (WordList, HTTP). module.go picks the driver from config.
- 2026-10-31 HF-5.15 (D9.4, ENG-567, DIS-2..5, DIS-10, DIS-91): the deck is no longer one SQL across tables. users answers a nearest-first bounded scan of the account side (users + passports; port.DiscoveryReads.DiscoveryCandidates, keyset (nearest_km, id), two branches so each uses its lat/lng index); profiles (settings + profile), photos (approved count + main photo) and subscriptions (HoldersOf a feature for a set) answer each scanned page by ids; discovery ranks in Go: the super likers, boosted members and likers are read by id, then each recency bucket is read nearest first only until no unread row can pass a read one (blurred distance >= (1 - DistanceJitter/2) x the nearest unread km). Page order and Top Picks scores are the same as the old SQL. Incognito is a filter on the scanned candidates (profile flag + one HoldersOf(INCOGNITO), likers exempt), no longer an exclusion list of every incognito member. A provider whose module.go keeps no store (profiles, photos; users passes m.store since HF-5.13) reaches it in its module-root discovery_reads.go by asserting biz.Store to the reads interface (a compile-time var _ in storage); its module phase may replace that with a Module field.
- 2026-10-31 HF-5.14 profiles: a module whose port DTO is also another module's wire type (profiles PublicProfile on matches, swipes, chats, discovery) keeps the tagged wire struct in port/ (PublicProfile, PassportPlace, PromptAnswer, Lifestyle, PublicSpotify, SpotifyArtist, SpotifyTrack, AdminProfile, with exported <x>Of mappers) while biz declares an untagged twin and port.Adapter maps it, because port.Adapter imports biz so biz cannot import port (auth's answer was to move its adapter out of port; profiles keeps port.Adapter for adapters_safety.go and wiring.go); transport/http reuses the port types and mappers so each schema name is declared once. A data-export file type (profile.json) lives in model/export.go with biz.Export as its alias, as matches does for ExportMatch. profileMembers / profilePassports stay in wiring.go until HF-5.27.
- 2026-10-31 Coordinator: a <consumer>_reads.go file another phase added inside a provider module belongs to the provider once the provider converts; a provider phase converts every *_reads.go in its module to the use-case style, and a consumer phase that adds one after the provider converted writes it in that style (HF-5.34 fixed photos/swipes_reads.go written on the removed Service). Before done, run pnpm gates:api after git merge plan/hf-5.
- 2026-10-31 HF-5.37 (DIS-10, supersedes the scan part of HF-5.15): a deck bucket scans in blurred order, not nearest first. usersport.DiscoveryCandidateQuery.Blur {Seed, Low, Jitter} makes the users scan order and page by order_km = nearest_km × (Low + Jitter × u), u = first 4 md5 bytes of Seed||id over 2^32 (dayJitter's seed viewerID+day+"dist"), keyset (OrderKm, ID) in DiscoveryCursor; a pooled row at or before the page's last (OrderKm, ID) is settled, so ties in distance (a crowd at one point) cost one page. Go's blurred rounds each step like float8 (explicit conversion, no FMA) so both sides compute the same key. Blur nil keeps nearest first (Top Picks, ids by Only).

## Phases

<!-- Filled by `pnpm task phase`; one `test` phase last, blocked by all others. -->

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-5.1](./phase-01-spec-rules) | Spec: transactions, runtime, Redis and deploy modes, outbox, realtime close, security, module convention | spec | opus | no | — |
| [HF-5.2](./phase-02-transactions) | API: one transaction key (common/dbtx) in every store, after-commit without cancel, gate | api | opus | no | HF-5.1 |
| [HF-5.3](./phase-03-runtime) | API: runtime hardening (timeouts, pool, readiness, shutdown drain) | api | opus | no | HF-5.1 |
| [HF-5.4](./phase-04-redis-cache-pubsub) | API: Redis drivers for cache and pub/sub | api | sonnet | no | HF-5.1 |
| [HF-5.5](./phase-05-redis-queue) | API: Redis queue driver, schedules once per tick, deploy modes | api | opus | no | HF-5.3, HF-5.4 |
| [HF-5.6](./phase-06-events-outbox) | API: domain events outbox (component/events) | api | opus | yes | HF-5.2 |
| [HF-5.7](./phase-07-security-auth-admin) | API: security of auth and admin sign-in | api | opus | no | HF-5.2 |
| [HF-5.8](./phase-08-security-realtime-config) | API: security of realtime, production config, uploads, store billing | api | sonnet | no | HF-5.3 |
| [HF-5.9](./phase-09-module-convention) | API: one module convention: common helpers, generator, matches as reference, table-ownership gate | api | opus | no | HF-5.2, HF-5.6 |
| [HF-5.10](./phase-10-web-realtime-close) | Web: realtime close codes and reconnect | web | haiku | no | HF-5.8 |
| [HF-5.11](./phase-11-mobile-realtime-close) | Mobile: realtime close codes and reconnect | mobile | haiku | no | HF-5.8 |
| [HF-5.12](./phase-12-module-auth) | API module auth to the convention | api | sonnet | no | HF-5.9, HF-5.7 |
| [HF-5.13](./phase-13-module-users) | API module users to the convention | api | sonnet | no | HF-5.12 |
| [HF-5.14](./phase-14-module-profiles) | API module profiles to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.15](./phase-15-module-discovery) | API module discovery to the convention, deck query and exclusions | api | opus | no | HF-5.9 |
| [HF-5.16](./phase-16-module-swipes) | API module swipes to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.17](./phase-17-module-chats) | API module chats to the convention | api | opus | no | HF-5.9 |
| [HF-5.18](./phase-18-module-photos) | API module photos to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.19](./phase-19-module-files-support) | API modules files and support to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.20](./phase-20-module-appconfig-realtime) | API modules appconfig and realtime to the convention | api | haiku | no | HF-5.9, HF-5.8 |
| [HF-5.21](./phase-21-module-safety) | API module safety to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.22](./phase-22-module-moderation-screening) | API module moderation part 1: screening and verification sub-folders | api | opus | no | HF-5.21 |
| [HF-5.23](./phase-23-module-moderation-actions) | API module moderation part 2: actions, queues, appeals, reports | api | opus | no | HF-5.22 |
| [HF-5.24](./phase-24-module-notifications) | API module notifications to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.25](./phase-25-module-subscriptions) | API module subscriptions to the convention | api | sonnet | no | HF-5.9 |
| [HF-5.26](./phase-26-module-admin) | API module admin to the convention | api | sonnet | no | HF-5.9, HF-5.7 |
| [HF-5.27](./phase-27-wiring-final) | API: wiring cleanup and the table-ownership gate without debt | api | opus | no | HF-5.13, HF-5.14, HF-5.15, HF-5.16, HF-5.17, HF-5.18, HF-5.19, HF-5.20, HF-5.23, HF-5.24, HF-5.25, HF-5.26, HF-5.32, HF-5.33 |
| [HF-5.28](./phase-28-docs) | Docs: Go boilerplate docs after the hardening | docs | sonnet | no | HF-5.27, HF-5.10, HF-5.11, HF-5.5 |
| [HF-5.29](./phase-29-tests) | Tests: race, driver contracts on Redis, HTTP, load and multi-replica | test | opus | no | HF-5.27, HF-5.28, HF-5.10, HF-5.11, HF-5.5, HF-5.30, HF-5.31, HF-5.32, HF-5.33, HF-5.34, HF-5.35, HF-5.36, HF-5.37, HF-5.38 |
| [HF-5.30](./phase-30-web-identity-in-use) | Web: sign-in copy for IDENTITY_IN_USE | web | haiku | no | HF-5.7 |
| [HF-5.31](./phase-31-mobile-identity-in-use) | Mobile: sign-in copy for IDENTITY_IN_USE | mobile | haiku | no | HF-5.7 |
| [HF-5.32](./phase-32-otp-kind-verify) | API: kind-checked OTP verify for email change and phone link | api | haiku | no | HF-5.13 |
| [HF-5.33](./phase-33-deck-exclusions-exact) | API: exact deck exclusions per candidate page (DIS-3) instead of the 5000-swipe window | api | sonnet | no | HF-5.15, HF-5.16 |
| [HF-5.34](./phase-34-fix-photos-swipes-reads-on-the) | Fix: photos swipes_reads on the use-case style | api | haiku | no | — |
| [HF-5.35](./phase-35-fix-production-refusal-of-an-empty) | Fix: Production refusal of an empty SMTP_HOST | api | haiku | no | — |
| [HF-5.36](./phase-36-fix-sign-out-closes-only-that) | Fix: Sign-out closes only that session's sockets | api | sonnet | no | — |
| [HF-5.37](./phase-37-fix-deck-reads-every-candidate-tied) | Fix: Deck reads every candidate tied in the jitter band | api | opus | no | — |
| [HF-5.38](./phase-38-fix-bound-the-top-picks-compute) | Fix: Bound the Top Picks compute | api | sonnet | no | HF-5.37 |
<!-- phases:end -->

## Success criteria

- [ ] 200 simultaneous mutual likes leave the pool free: every request answers, exactly one match per
      pair (D2, MAT-3), measured by the benchmark rerun of HF-5.29.
- [ ] `DEPLOY_MODE=cluster` with two `cmd/api --worker=false` and one `cmd/worker` on Redis: OTP
      verify on either replica, realtime across replicas, each schedule tick runs once, each event
      listener runs once (D3..D5, ENG-36, ENG-103).
- [ ] SIGTERM under load loses no accepted job with `QUEUE_DRIVER=redis`; sockets close with 1001
      (D6).
- [ ] A signed-out, revoked or banned member's socket closes with 4001 at once (D6, ENG-37).
- [ ] Production refuses the sample JWT key, the stub providers and the log mailer (HF-5.1 rules).
- [ ] Every module is `New(d, Providers{…})`, has the D8 shape, and `pnpm gen api:module x`
      writes that same shape; `table_debt/` is gone and `check:structure` fails on a cross-module
      table read (ENG-480, ENG-567).
- [ ] The OpenAPI contract is unchanged; `pnpm typecheck:all`, `pnpm gen:check`, `pnpm check:docs`
      pass.

## Out of scope

- Moving dating fields (birthday, gender, `interested_in`, location, passports) off `users`: a
  fork removes dating with the strip procedure (ENG-561..564).
- Splitting the baseline migration per module.
- New product behaviour.

## Open questions

- None blocking. A worker that hits one records it with `pnpm task decide HF-5 "…"`.
