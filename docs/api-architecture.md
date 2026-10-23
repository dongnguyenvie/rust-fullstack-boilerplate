# API architecture

How `apps/api` (NestJS 12, GraphQL code-first on Apollo 5, Prisma 7, BullMQ 6) is laid out and what
may import what. The rules with IDs live in `apps/specs/specs/heart-flint/engineering.md`
*API structure* (ENG-470..481), *API module conventions* (ENG-350..356), *GraphQL naming and
pagination* (ENG-58..66), *API runtime conventions* (ENG-89..104), *Prisma schema* (ENG-120..130),
*Migrations and seed* (ENG-400..405) and *Generators* (ENG-510..517); this page is the map and the
reasons.

## Layout

```
apps/api/
  src/
    main.ts                 bootstrap (helmet, cors, pipes, swagger, global prefix `api`)
    app.module.ts           composition root: CoreModule, QueueModule, GraphqlModule, every domain module
    @generated-dto/         Prisma output (prisma-nestjs-graphql), never hand-edited, not imported today
    modules/
      @core/                infrastructure, global: config, prisma, redis, cache, s3, email (+ `mail` queue),
                            crypto, logger, observability, errors, filters, guards, decorators,
                            rate-limit, graphql (+ pub/sub), auth (member sessions), audit, ports
      @shared/              GraphQL helpers: dtos (PageInfo), enums (register-graphql-enums),
                            pagination (paginate, cursors), scalars, validators, plain utils
      @queue/               BullMQ only: QueueModule (connection, default job options),
                            core/ (registerQueue, jobId, cron helpers)
      <module>/             one domain module (ENG-350):
        index.ts            barrel: the only path another module imports
        <m>.module.ts  <m>.resolver.ts  <m>-admin.resolver.ts  <m>.service.ts
        <m>.constants.ts  <m>.errors.ts  <m>.events.ts  <m>-analytics.listener.ts
        *.checker.ts *.guard.ts *.matcher.ts    contracts a lower module implements (ENG-473)
        dtos/               <op>.input.ts / <op>.output.ts per root operation, <entity>.dto.ts
        services/           use-case services (ENG-481), implementations of other modules' ports
        providers/          pluggable vendor adapters (SMS, GIF, moderation, …)
        jobs/               <queue>.jobs.ts, <queue>.processor.ts, *.cron.ts
        utils/              pure helpers shared by the module's services (<name>.util.ts)
        <topic>/            a topic with a module-sized surface (profiles/spotify), laid out the same
  prisma/
    schema/                 base.prisma + one <module>.prisma per module (ENG-121)
    migrations/             baseline + one folder per change (ENG-400)
    seed.ts  seed/          idempotent seed (ENG-403), demo members (ENG-404)
  scripts/                  check-structure.ts, check-dto-names.ts, check-user-data.ts, generate-schema.ts
  test/                     unit test toolkit (`@test/index`, ENG-442..446) and e2e/ (ENG-450..457)
  schema.gql                written by `pnpm --filter api schema:generate`; input of both client codegens
```

Read `support` (small: one queue, member and admin resolvers) and `matches` (events, a port
implementation, use-case services, a cron) before writing a module.

## Layers

```
@core, @shared, @queue            infrastructure: never import @modules/* (ENG-470)
        ↑
files, app-config → auth, photos, support → users → subscriptions → profiles → discovery
  → swipes → matches → safety → chats → moderation → notifications → admin        (ENG-471)
```

- A module imports only modules of a **lower** layer, never its own layer or above (ENG-471). The
  order is `LAYERS` in `apps/api/scripts/check-structure.ts`; a new module gets a slot there and in
  ENG-471 in the same commit (`pnpm gen api:module` adds the `LAYERS` slot).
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
| Infrastructure | `@core/<area>/<file>`, `@shared/<area>/<file>`, `@queue/core`; never `../@core` (ENG-354) |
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
| Enum a client reads | `packages/core/src/enums/`, registered in `@shared/enums/register-graphql-enums.ts` | ENG-104, ENG-320 |
| API-only enum | `<m>.constants.ts`, `registerEnumType` right after it | ENG-104, ENG-352 |
| Error code | `ErrorCode` in `@repo/core` + `<m>.errors.ts` (`<Module>Error extends DomainError`) | ENG-51..53 |
| Domain event / pub-sub topic | `<X>_EVENTS` / `<X>_TOPICS` in `<m>.events.ts` | ENG-91 |
| Event handler | `<m>-<source>.listener.ts` (`@OnEvent`) | ENG-474, ENG-479 |
| Background job | `jobs/<queue>.jobs.ts` + `jobs/<queue>.processor.ts`, `registerQueue()` in the module | ENG-102, ENG-476 |
| Recurring work | job scheduler on the module's queue; a bounded sweep may be `jobs/*.cron.ts` | ENG-103 |
| Vendor adapter | `providers/` behind a `<FEATURE>_PROVIDER` switch | ENG-350, ENG-76 |
| Env var | `@core/config/configuration.ts` + `env-validation.ts` + `.env.example` | ENG-73..78, ENG-405 |
| Table | `prisma/schema/<m>.prisma`, migration, `users/user-data.registry.ts` entry | ENG-120..129, ENG-400 |
| Rate limit | `@PublicRateLimit` (public ops) or `RateLimiterService` (quotas) | ENG-81..83 |

File names carry a role suffix (`.service`, `.resolver`, `.processor`, `.listener`, `.port`,
`.jobs`, …; ENG-351, ENG-479); no bare names and no `.helper`.

## Generators

```sh
pnpm gen api:module badges                                   # module, barrel, AppModule, LAYERS, model stub
pnpm gen api:operation badges badges --paged                 # member query with a cursor page
pnpm gen api:operation badges adminBadges --admin --permission SUPPORT_READ
pnpm gen api:service badges badge-awards                     # use-case service (ENG-481)
pnpm gen api:job badges recount --service badge-awards       # queue declaration + processor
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
| `pnpm check:dto` | regenerates `schema.gql`, then lists operations that break ENG-58..66 (must stay at 0) |
| `pnpm --filter api check:user-data` | every Prisma model listed in `USER_DATA_REGISTRY` (ENG-129); run it when you add a model |
| `pnpm lint:names` | kebab-case files and folders, `@`-prefixed infra folders (`.ls-lint.yml`) |
| `pnpm --filter api test` | unit specs, test tickets only (ENG-440..446) |

`pnpm typecheck:all` runs the first three. Before committing a schema change,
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
5. Clients: `pnpm gen web:graphql matches matchStats` / `pnpm gen mobile:graphql matches matchStats`,
   then `pnpm --filter web codegen` / `pnpm --filter mobile codegen`.

### Add a background job

1. `pnpm gen api:job matches remind --service match-expiry` adds `MATCHES_JOBS.remind`
   (`'matches.remind'`) and a `RemindJob` payload to `jobs/matches.jobs.ts`, a `case` in
   `jobs/matches.processor.ts` that calls `MatchExpiryService.remind()`, and `registerQueue()` in
   the module when it is the first job.
2. The producer injects the typed queue and builds the id with `jobId` (ENG-102):

   ```ts
   constructor(@InjectQueue(MATCHES_QUEUE) private readonly queue: Queue<MatchesJob>) {}
   await this.queue.add(MATCHES_JOBS.remind, { matchId }, { jobId: jobId(MATCHES_JOBS.remind, matchId) });
   ```

3. Recurring work is a job scheduler on the same queue (`upsertJobScheduler` at module init); a
   bounded sweep may be a `jobs/<name>.cron.ts` with `CRON_OPTIONS` and a Redis lock (ENG-103).
4. Queue and job names live in Redis: never rename one that has shipped (ENG-476).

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
  their `dist`: rebuild them after a pull (ENG-530).
