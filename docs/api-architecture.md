# API architecture

How `apps/api` (NestJS 12, GraphQL code-first on Apollo 5, Prisma 7, BullMQ 6) is laid out and what
may import what. The rules with IDs live in `apps/specs/specs/heart-flint/engineering.md`
*API structure* (ENG-470..488), *API module conventions* (ENG-350..356), *GraphQL naming and
pagination* (ENG-58..66), *API runtime conventions* (ENG-89..104), *Prisma schema* (ENG-120..130),
*Migrations and seed* (ENG-400..405) and *Generators* (ENG-510..517); this page is the map and the
reasons.

## Layout

```
apps/api/
  src/
    main.ts                 bootstrap (helmet, cors, pipes, swagger, global prefix `api`)
    worker.ts               worker-only entry: no HTTP server, boots WorkerModule (ENG-488)
    app.module.ts           API composition root: BASE_MODULES, GraphqlModule, FEATURE_MODULES and
                            ProcessorsModule (conditional: `ConditionalModule.registerWhen`, off when JOBS_WORKERS=off)
    worker.module.ts        worker composition root: BASE_MODULES, PubSubModule, FEATURE_MODULES, ProcessorsModule
    feature-modules.ts      BASE_MODULES (CoreModule, events, observability, auth, JobsModule) and FEATURE_MODULES (every domain module)
    @generated-dto/         Prisma output (prisma-nestjs-graphql), gitignored (ENG-545), not imported today
    modules/
      @core/                infrastructure, global: config, prisma, redis, cache, s3, email,
                            crypto, logger, observability, errors, filters, guards, decorators,
                            rate-limit, graphql (+ pub/sub), auth (member sessions), audit, entitlements,
                            interceptors, utils; ports are `<area>/<name>.port.ts` files
      @shared/              GraphQL helpers: dtos (PageInfo), enums (register-graphql-enums),
                            pagination (paginate, cursors), scalars, validators, plain utils
      @jobs/                every queue, producer, schedule and worker (ENG-482):
        jobs.module.ts      global JobsModule: BullMQ connection, default job options, all queues, producers
        contracts/          queues.ts (QUEUES), payloads.ts, schedules.ts (SCHEDULES), job-id.ts
        producers/          <lane>.producer.ts per lane, enqueue.ts (addUnique)
        processors/         ProcessorsModule, dispatch(), LaneProcessor, JobSchedulesService,
                            <lane>/<lane>.processor.ts + <lane>.handlers.ts
      <module>/             one domain module (ENG-350):
        index.ts            barrel: the only path another module imports
        <m>.module.ts  <m>.resolver.ts  <m>-admin.resolver.ts  <m>.service.ts
        <m>.constants.ts  <m>.errors.ts  <m>.events.ts  <m>-analytics.listener.ts
        *.checker.ts *.guard.ts *.matcher.ts    contracts a lower module implements (ENG-473)
        dtos/               <op>.input.ts / <op>.output.ts per root operation, <entity>.dto.ts
        services/           use-case services (ENG-481), implementations of other modules' ports
        providers/          pluggable vendor adapters (SMS, GIF, moderation, …)
        utils/              pure helpers shared by the module's services (<name>.util.ts)
        <topic>/            a topic with a module-sized surface (profiles/spotify), laid out the same
  prisma/
    schema/                 base.prisma + one <module>.prisma per module (ENG-121)
    migrations/             baseline + one folder per change (ENG-400)
    seed.ts  seed/          idempotent seed (ENG-403), demo members (ENG-404)
  scripts/                  check-structure.ts, check-dto-names.ts, check-user-data.ts, generate-schema.ts
  test/                     unit test toolkit (`@test/index`, ENG-442..446) and e2e/ (ENG-450..457, ENG-565, ENG-566)
  schema.gql                written by `pnpm --filter api schema:generate`, gitignored; input of both codegens
```

Read `support` (small: member and admin resolvers) and `matches` (events, a port implementation,
use-case services, a single-job lane) before writing a module; `users` has the lane with several jobs.

## Layers

```
@jobs/processors      top layer: imports domain barrels; only `app.module.ts` and `worker.module.ts` import it (ENG-487)
        ↑
@core, @shared, @jobs infrastructure: never import @modules/* (ENG-470)
        ↑
files, app-config → auth, photos, support → users → subscriptions → profiles → discovery
  → swipes → matches → safety → chats → moderation → notifications → admin        (ENG-471)
```

- A module imports only modules of a **lower** layer, never its own layer or above (ENG-471). The
  number is `MODULE_LAYER` in the module's own `<m>.module.ts`, which `apps/api/scripts/check-structure.ts`
  reads, so a new module edits no shared list (`pnpm gen api:module` writes it). Default slots (10 / 20
  foundations, 30 `users`, 40..120 domain modules in steps of 10, 900 `admin`) and how a content module
  picks one are in ENG-471.
- The module graph has no cycle and no `forwardRef` between modules (ENG-472).
- When a lower module needs something from a higher one, it declares a **port**: an interface plus
  a `Symbol` token in its own contract file or in `@core/<area>/<name>.port.ts`. The higher module
  binds it (`{ provide: TOKEN, useExisting }`), exports it and is `@Global()` (ENG-473):

  ```ts
  // @core/auth/consent.port.ts
  export interface ConsentChecker {
    hasCurrent(userId: string): Promise<boolean>;
  }
  export const CONSENT_CHECKER = Symbol('CONSENT_CHECKER');
  // auth binds it; ConsentGuard (@core) injects @Inject(CONSENT_CHECKER) without importing auth.
  ```

- A lower module that must **read** a higher module's data asks through a reader port, never a
  Prisma query on the higher module's tables (ENG-567). `profiles/block.checker.ts` declares
  `BlockChecker.blockedAmong(viewerId, userIds)` and `BLOCK_CHECKER`; safety implements it in
  `safety-block.checker.ts` and binds it in `safety.module.ts`; profiles, swipes, matches, chats and
  notifications inject it. One call answers a whole batch. A port several layers share goes in
  `@core`: `pnpm gen api:port post-reader --area posts --bind posts`.
- When a higher module's event must change a lower module's data, the **higher** module listens and
  calls a method the lower module exports (ENG-474): `chats.messageSent` →
  `MatchExpiryService.onMessageSent` in `chats-reactions.listener.ts`. A module listens only to its
  own events and those of lower modules.
- Infrastructure is the one place a shared service lives. Member sessions are `@core/auth`
  (ENG-477), the staff audit log is `@core/audit`, each module maps its own analytics events in
  `<module>-analytics.listener.ts` (ENG-478).

Why: the layer order is the order in which the product is built (a match needs swipes, a chat needs
a match), so an import that runs upward is a design smell before it is a cycle. Ports and upward
reactions keep the dependency one-way while letting data flow both ways.

## Imports

| What | How |
|---|---|
| Infrastructure | `@core/<area>/<file>`, `@shared/<area>/<file>`, `@jobs/contracts`, `@jobs/producers`; never `../@core` (ENG-354) |
| `@jobs/processors` | never from a domain module: only `app.module.ts` and `worker.module.ts` import it (ENG-487) |
| Another domain module | its barrel only: `import { MatchesService } from '@modules/matches'` (ENG-475) |
| A file of the same module | a relative path, never `@modules/<own module>` (ENG-475) |
| Shared vocabularies | `@repo/core` (enums a client needs, `ErrorCode`, limits; ENG-104, ENG-128) |
| Prisma-generated GraphQL classes | `@generated-dto/...`: allowed but unused; entity types are `dtos/<entity>.dto.ts` (ENG-59, ENG-352) |
| Test toolkit | `@test/index` (specs only, ENG-442) |

A barrel exports what other modules use: the Nest module, services, port tokens with their
interfaces, DTO classes other modules extend or return, constants and events (ENG-475).
`app.module.ts` is the composition root and imports each `*.module` by path.

## Where code goes

| Kind of code | Place | Rule |
|---|---|---|
| Root query or mutation | resolver method + `dtos/<op>.input.ts` / `<op>.output.ts` | ENG-58..62, ENG-352 |
| Staff-only operation | `<m>-admin.resolver.ts`, name starts with `admin`, `@PoliciesGuard` | ENG-62, ENG-69, ENG-355 |
| Business logic | `<m>.service.ts`; past ~300 lines, `services/<use-case>.service.ts` | ENG-481 |
| Entity / payload GraphQL type | `dtos/<entity>.dto.ts` (`<Noun>Model` with `@ObjectType('<Noun>')` on a Prisma clash) | ENG-59, ENG-352 |
| Enum a client reads | `packages/core/src/enums/`; registers itself, optional description in `@shared/enums/register-graphql-enums.ts` | ENG-104, ENG-320, ENG-546 |
| API-only enum | `<m>.constants.ts`, `registerEnumType` right after it | ENG-104, ENG-352 |
| Error code | `ErrorCode` in `@repo/core` + `<m>.errors.ts` (`<Module>Error extends DomainError`) | ENG-51..53 |
| Domain event / pub-sub topic | `<X>_EVENTS` / `<X>_TOPICS` in `<m>.events.ts` | ENG-91 |
| Event handler | `<m>-<source>.listener.ts` (`@OnEvent`) | ENG-474, ENG-479 |
| Queue, job name, payload | `QUEUES` and `payloads.ts` in `@jobs/contracts` | ENG-102, ENG-483 |
| Sending a job | `<Lane>Producer` method in `@jobs/producers`, injected by the service | ENG-484 |
| Running a job | handler in `@jobs/processors/<lane>/<lane>.handlers.ts` calling one domain service method | ENG-485, ENG-476 |
| Recurring work | entry in `SCHEDULES` (`@jobs/contracts/schedules.ts`); a bounded sweep is a `housekeeping` job | ENG-103, ENG-486 |
| Vendor adapter | `providers/` behind a `<FEATURE>_PROVIDER` switch | ENG-350, ENG-76 |
| Env var | `@core/config/configuration.ts` + `env-validation.ts` + `.env.example` | ENG-73..78, ENG-405 |
| Table | `prisma/schema/<m>.prisma`, migration, `users/user-data.registry.ts` entry | ENG-120..129, ENG-400 |
| Rate limit | `@PublicRateLimit` (public ops) or `RateLimiterService` (quotas) | ENG-81..83 |
| Reading a higher module's data | a reader port the higher module binds, never its tables | ENG-473, ENG-567 |
| GET of a URL a user or third party chose | `safeGet()` from `@shared/utils/safe-get.util.ts`, never a plain `fetch` (SSRF) | ENG-568 |

File names carry a role suffix (`.service`, `.resolver`, `.producer`, `.processor`, `.handlers`,
`.listener`, `.port`, …; ENG-351, ENG-479); no bare names and no `.helper`.

## Generators

```sh
pnpm gen api:module badges                                   # module, barrel, FEATURE_MODULES, MODULE_LAYER, model stub
pnpm gen api:operation badges badges --paged                 # member query with a cursor page
pnpm gen api:operation badges badgeSettings --no-input       # query with no argument, no input type (ENG-555)
pnpm gen api:operation badges adminBadges --admin --permission SUPPORT_READ
pnpm gen api:service badges badge-awards                     # use-case service (ENG-481)
pnpm gen api:job badges recount --service badge-awards       # lane, job name, payload, producer, handler
pnpm gen api:job badges nightly-recount --service badge-awards --cron "0 3 * * *"   # + SCHEDULES entry
pnpm gen api:event badges awarded --listen notifications     # event constant + @OnEvent handler
pnpm gen api:port badge-checker --area badges --bind badges  # port in @core + binding
pnpm gen core:enum BadgeKind --values GOLD,SILVER --area badge
```

Every target takes `--dry` (print the plan) and `--help`, never overwrites a file and prints the
follow-ups (migration, `prisma:generate`, codegen, spec lines) under `next:` (ENG-510..515).

## Gates

| Command | Checks |
|---|---|
| `pnpm --filter api typecheck` | `tsc --noEmit` |
| `pnpm --filter api check:structure` | infra → domain, deep and self-alias imports, layer order, cycles, unlisted modules; warns on a service or resolver over 450 lines (ENG-480, ENG-481) |
| `pnpm --filter api check:boot` | compiles the DI graph of `AppModule` and `WorkerModule` with a stub env, no database or Redis (ENG-552) |
| `pnpm check:migrations` | migration folders: `<timestamp>_<snake_case>`, unique timestamps, baseline first (ENG-550) |
| `pnpm check:dto` | regenerates `schema.gql`, then lists operations that break ENG-58..66 (must stay at 0) |
| `pnpm --filter api check:user-data` | every Prisma model listed in `USER_DATA_REGISTRY` (ENG-129); run it when you add a model |
| `pnpm lint:names` | kebab-case files and folders, `@`-prefixed infra folders (`.ls-lint.yml`) |
| `pnpm --filter api test` | unit specs, test tickets only (ENG-440..446) |

`pnpm typecheck:all` runs the first five. Before committing a schema change,
`prisma migrate diff --exit-code --from-migrations prisma/migrations --to-schema prisma/schema`
reports no difference (ENG-400).

## Worked examples

### Add a query

1. Write or find the spec rule (`apps/specs/specs/heart-flint/<area>.md`).
2. `pnpm gen api:operation matches matchStats` writes `dtos/match-stats.input.ts` / `.output.ts`, a
   `@MemberGuard()` resolver method in `matches.resolver.ts` and a service method. Add
   `--service <use-case>` to put the method in a use-case service, `--paged` for a list.
3. Fill in the TODOs: input fields with `class-validator`, the payload's named field (ENG-60), the
   service query. Errors are `MatchesError` codes from `ErrorCode` (ENG-51..53).
4. `pnpm check:dto` (regenerates `schema.gql`), `pnpm --filter api typecheck`,
   `pnpm --filter api check:structure`.
5. Clients: `pnpm gen web:graphql matchStats` / `pnpm gen mobile:graphql matchStats`,
   then `pnpm --filter web codegen` / `pnpm --filter mobile codegen`.

### Add a background job

The flow is: contract, producer, handler, schedule. `@jobs` owns all four; the domain module owns
only the service the handler calls (ENG-476, ENG-482).

1. `pnpm gen api:job matches remind --service match-expiry` creates the lane when it is missing and
   adds the job to `QUEUES.matches.jobs` (`remind: 'matches.remind'`) with a `RemindJob` payload in
   `payloads.ts` (ENG-483), an `enqueueRemind` method on `MatchesProducer`, a `RemindHandler` in
   `matches.handlers.ts` and its entry in `MatchesProcessor` (ENG-484, ENG-485). Use
   `--module <domain-module>` when the service sits in another module and
   `--cron "<pattern>"` for recurring work.
2. Fill in the TODOs. The handler stays thin: it calls `MatchExpiryService.remind()` (exported by
   the `matches` barrel) and throws to retry. The caller injects the producer, never a `Queue`:

   ```ts
   constructor(private readonly matchesJobs: MatchesProducer) {}
   await this.matchesJobs.enqueueRemind(matchId);   // jobId(QUEUES.matches.jobs.remind, matchId), via addUnique
   ```

3. Recurring work is an entry of `SCHEDULES` in `contracts/schedules.ts` with a literal UTC cron
   `pattern` and a `schedulerId`; `JobSchedulesService` registers it at boot (ENG-103, ENG-486). A
   bounded clean-up sweep is a job on the `housekeeping` lane (`housekeeping-<module>-<sweep>`),
   not an `@Cron`.
4. Queue names, job names and scheduler ids live in Redis: never rename one that has shipped
   (ENG-476, ENG-486). A job name without a handler fails to compile, and an unknown name fails the
   job (ENG-485). `pnpm --filter api check:structure` guards the layout (ENG-480).

### Scaling workers

By default one API process runs the GraphQL server and every worker (`JOBS_WORKERS=on`). To scale
them apart, set `JOBS_WORKERS=off` on the API instances (they still enqueue, but run no worker and
register no schedule) and run worker processes with `pnpm --filter api start:worker`
(`pnpm --filter api dev:worker` while developing): `src/worker.ts` boots the same handlers without
an HTTP server (ENG-488). `dev:worker` builds into `dist-worker/` (`tsconfig.worker.json`), so it
runs beside a `dev` API started with `JOBS_WORKERS=off`. `ProcessorsModule` is imported once per
process (ENG-487).

### React to another module's event

An edge always points down the layers (ENG-474):

- Downward listen: `chats` sits above `safety`, so `chats-reactions.listener.ts` listens to
  `SAFETY_EVENTS.blocked` and closes the conversation.
- Upward effect: a sent message must push back a match's expiry, but `matches` sits below `chats`
  and may not listen to it. So `chats` listens to its own `chats.messageSent` and calls
  `MatchExpiryService.onMessageSent`, which the `matches` barrel exports.

For a new event, `pnpm gen api:event safety muted --listen notifications` adds the constant and
payload to `safety.events.ts` and a handler in `notifications/notifications-safety.listener.ts`
(`notifications` is above `safety`, so the edge is allowed).

### Add a module

1. Add the spec section and the module's slot in ENG-471.
2. `pnpm gen api:module badges` (or `--layer <m>` / `--before <m>` to place it; `--no-model` for no
   table).
3. Fill the model in `prisma/schema/badges.prisma` (ENG-120..129), then
   `pnpm --filter api db:migrate -- --name badges` and `pnpm --filter api prisma:generate`.
4. Set the model's purge fate in `users/user-data.registry.ts` once it holds member ids (ENG-129),
   then `pnpm --filter api check:user-data`.

## Lessons

- Prisma's `@FieldType({ from })` must point at a leaf constants file or `@repo/core`, never a
  service: the generated DTOs import it, and a service import pulls Nest providers into every
  model (ENG-127, ENG-470).
- A port token must be exported by a `@Global()` module, or the lower module fails to resolve it
  at boot, not at typecheck (ENG-473).
- `pnpm --filter api typecheck` and `schema:generate` read `@repo/core` and `@repo/email` from
  their `dist`: run `pnpm generate` after a pull (ENG-530, ENG-545). `schema:generate` regenerates
  the Prisma client first and does not typecheck, so a broken contract is a schema error, not a
  type error.
