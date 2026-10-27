# apps/api

NestJS + GraphQL code-first (Apollo) + Prisma 7 + Postgres + Redis + BullMQ, port 7001. Map,
reasons and worked examples: `docs/api-architecture.md`. Rules: `apps/specs/specs/heart-flint/engineering.md`
(*API structure*, *API module conventions*, *GraphQL naming and pagination*, *API runtime
conventions*, *Prisma schema*, *Migrations and seed*, *API tests*). Workflow: `docs/workflow.md`.

## Rules that matter most

1. `@core`, `@shared` and `@jobs` never import a domain module; `@jobs/processors` is the top
   layer and imports barrels only (ENG-470, ENG-487).
2. A module imports only modules of a lower `MODULE_LAYER` (declared in its own `<m>.module.ts`, checked by `scripts/check-structure.ts`);
   no cycles, no `forwardRef` between modules (ENG-471, ENG-472).
3. A lower module that needs a higher one declares a port (interface + `Symbol` token); the higher
   module binds it and is `@Global()` (ENG-473). A higher module's event that must change lower data
   is handled by the higher module calling a method the lower one exports (ENG-474).
4. Another module is imported only through its barrel `@modules/<module>`; inside a module, relative
   paths; infrastructure only through `@core/*`, `@shared/*`, `@jobs/*` (ENG-354, ENG-475).
5. Module layout and file suffixes: `<m>.module.ts`, `.resolver.ts`, `.service.ts`, `.constants.ts`,
   `.errors.ts`, `.events.ts`, `dtos/`, `services/`, `providers/`, `utils/` (ENG-350,
   ENG-351, ENG-479). GraphQL classes live in `dtos/` (ENG-352).
6. A service or resolver past ~300 lines is split into `services/<use-case>.service.ts`; the
   original class keeps the methods other modules call (ENG-481).
7. Root operations: `fooBar(input: FooBarInput!): FooBarOutput`, files `dtos/foo-bar.input.ts` /
   `.output.ts`, named payload fields, pages `{ data, pageInfo }` via `paginate()` and the cursor
   helpers of `@shared/pagination` (ENG-58..61). A Prisma name clash is `MatchModel` with
   `@ObjectType('Match')` (ENG-59).
8. Staff-only operations start with `admin`, sit in `<m>-admin.resolver.ts` and use
   `@PoliciesGuard({ permissions })`; member operations use `@MemberGuard()` (ENG-62, ENG-67..72,
   ENG-355).
9. Every client-visible refusal is a `DomainError` subclass with a code from `ErrorCode` in
   `@repo/core` (ENG-51..57).
10. Jobs: `@jobs` owns every lane. Queue and job names in `QUEUES`, payloads, `SCHEDULES` and ids from
    `jobId()` are contracts; a service sends through `<Lane>Producer`, never a `Queue`; a thin handler
    calls one service method; no `@Cron`, no `bullmq` import outside `@jobs`. Queue names, job names
    and scheduler ids never change (ENG-102, ENG-103, ENG-476, ENG-482..488).
11. Events are `<X>_EVENTS` constants in `<m>.events.ts` (`<module>.<pastTense>`), never raw strings
    (ENG-91).
12. Env vars go through `@core/config/configuration.ts`, `env-validation.ts` and `.env.example`;
    no `config.get('RAW_NAME')` (ENG-73..78, ENG-405).
13. Prisma: one `prisma/schema/<module>.prisma` per module, models PascalCase singular, tables and
    columns snake_case, `Timestamptz(6)`, enum columns are `String` + `@FieldType`, no cross-module
    foreign keys, every model in `users/user-data.registry.ts` (ENG-120..129).
14. Schema changes ship as migrations; never `prisma db push`, never edit an applied migration
    (ENG-400).
15. Unit specs (test tickets only) sit next to the file as `<name>.spec.ts`, use `@test/index`, and
    touch no network, real DB or Redis (ENG-440..446).

## Generators

```sh
pnpm gen api:module <name>                      # + db:migrate, prisma:generate
pnpm gen api:operation <module> <fooBar> [--mutation] [--admin] [--paged] [--no-input] [--service <use-case>]
pnpm gen api:service <module> <use-case>
pnpm gen api:job <lane> <job> --service <service-file-stem> [--module <domain-module>] [--cron "<pattern>"]
pnpm gen api:event <module> <pastTenseCamel> [--listen <module>]
pnpm gen api:port <name> [--area <core-area>] [--bind <module>]
pnpm gen core:enum <Name> --values A,B --area <file>
```

`--dry` prints the plan; `pnpm gen <target> --help` shows every flag (ENG-510..517).

## Gates

```sh
pnpm --filter api typecheck
pnpm --filter api check:structure     # ENG-480
pnpm --filter api check:boot          # DI graph compiles, no DB or Redis (ENG-552)
pnpm check:migrations                 # after adding a migration (ENG-550)
pnpm check:dto                        # regenerates schema.gql, must report 0
pnpm --filter api check:user-data     # after adding a model
pnpm lint:names
pnpm typecheck:all                    # before syncing
```

Database: `pnpm --filter api db:migrate -- --name <what>`, `pnpm --filter api db:reset`,
`pnpm --filter api seed`. Setup and env: `apps/api/README.md`.

Worker: `pnpm --filter api start:worker` runs the worker-only process, with `JOBS_WORKERS=off` on the API
(ENG-488).
