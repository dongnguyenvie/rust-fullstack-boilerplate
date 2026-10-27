# Heart Flint API — NestJS Backend

NestJS v12 · GraphQL (Apollo v5, code-first) · REST (Swagger) · Prisma v7 · BullMQ v6 · Redis (ioredis v5)

Product scope: `SUMMARY.md` at the repo root. Business spec: `apps/specs/specs/heart-flint/`.

---

## Quick Start

```bash
cp .env.example .env               # defaults match docker-compose.dev.yml (set ADMIN_EMAIL / ADMIN_PASSWORD for the first admin)
docker compose -f docker-compose.dev.yml up -d   # from the repo root: Postgres, Redis, Mailpit
                                                 # add `--profile local-s3` for a local MinIO (see the compose file for the S3_* values)
pnpm install
pnpm generate                     # from the repo root: core + email dist/, Prisma client +
                                   # @generated-dto, schema.gql, web + mobile codegen (ENG-545)
pnpm --filter api db:migrate       # apply prisma/migrations to the local database
pnpm --filter api seed             # legal v1, app config, first admin; SEED_DEMO=true adds demo members
pnpm --filter api dev              # start dev server (port 7001)
pnpm --filter api typecheck        # the gate, with check:structure and check:dto (docs/workflow.md)
```

### Database

The schema is `prisma/schema/*.prisma`; the database changes only through `prisma/migrations/` (ENG-400).

| Script | Does |
|---|---|
| `db:migrate` | `prisma migrate dev`: applies pending migrations, or creates one after a schema edit (`-- --name <what>`) |
| `db:deploy` | `prisma migrate deploy`: production and CI, never creates anything |
| `db:reset` | drops the local database, re-applies every migration, runs the seed |
| `seed` | idempotent reference data (ENG-403); `seed:admin` and `seed:demo` run one part |

Never use `prisma db push`. Hand-written SQL (CHECK constraints) lives at the end of the baseline migration (ENG-401).

REST: `http://localhost:7001/api` · Swagger: `http://localhost:7001/api-docs` · GraphQL: `http://localhost:7001/graphql` · GraphiQL UI: `http://localhost:7001/graphql-ui`

---

## End-to-end tests

`pnpm --filter api test:e2e` boots the real `AppModule` against a throwaway Postgres and Redis (Docker required).
Global setup starts `test/e2e/compose.yml`, runs `prisma migrate deploy` and the seed; teardown removes the containers.

- Ports: Postgres 55432, Redis 56379 (override with `E2E_PG_PORT` / `E2E_REDIS_PORT`).
- `E2E_KEEP=1` leaves the containers running after the run.
- Mail (in-memory sink), S3 (fake) and Rekognition / app stores (stubs) are faked; queues, workers and pub/sub are real.
- `bootApp()` (`test/e2e/support/app.ts`) clears the `rl:*` rate-limit keys and resets the seeded admin for each suite (ENG-566).
- `support/accounts.ts`, `client.ts`, `mail-sink.ts`, `fake-s3.ts` are domain-neutral; the dating onboarding flow is `support/onboarding.ts` (ENG-565).
- Flows: member sign-in and refresh, onboarding, match and chat subscription, report and block, admin TOTP and moderation.
- Not part of `pnpm --filter api test` or `pnpm verify`. Rules: engineering.md ENG-450..457.

## Admin Accounts

Staff of the admin console are `admin_accounts` rows (ACC-80..85), never members. Create the first one
with `ADMIN_EMAIL=… ADMIN_PASSWORD=… pnpm --filter api seed:admin`; it enrols TOTP at first sign-in, and
later admins are created from the console. Its role (`moderator` | `admin`) grants the permission set in
`ROLE_PERMISSIONS` (`packages/core/src/constants/rbac.constant.ts`), which mirrors the RBAC table in
`apps/specs/specs/heart-flint/admin.md`. `pnpm --filter api seed` also publishes placeholder legal
documents and the app config row; `SEED_DEMO=true` (or `seed:demo`) adds demo members.

---

## Folder Structure

Where code goes, the module layers and what may import what: [`docs/api-architecture.md`](../../docs/api-architecture.md)
(rules ENG-350..356 and ENG-470..488). Agent rules for this app: [`CLAUDE.md`](CLAUDE.md).

```
prisma/
├── migrations/                # baseline + every later change (ENG-400)
├── schema/                    # multi-file Prisma schema: base.prisma + one file per module
├── seed.ts                    # `pnpm --filter api seed` — legal v1, app config, first admin, optional demo members
└── seed/                      # admin.ts, demo-members.ts
src/
├── app.module.ts              # API composition root — BASE_MODULES, GraphqlModule, FEATURE_MODULES, ProcessorsModule
│                              # (conditional: off when JOBS_WORKERS=off)
├── worker.module.ts           # worker composition root — BASE_MODULES, PubSubModule, FEATURE_MODULES, ProcessorsModule
├── feature-modules.ts         # BASE_MODULES (core, auth, jobs) and FEATURE_MODULES (every domain module)
├── app.controller.ts          # GET /api/health
├── main.ts                    # bootstrap (helmet, cors, pipes, swagger, global prefix `api`)
├── worker.ts                  # worker-only entry, no HTTP server (boots WorkerModule, ENG-488)
├── @generated-dto/            # Prisma output (prisma-nestjs-graphql); not imported by the modules
└── modules/
    ├── @core/                 # infra (CoreModule is @Global): config, prisma, redis, cache, logger, crypto,
    │                          # s3, rate-limit, auth (member sessions), audit, guards, decorators,
    │                          # interceptors, filters, errors, email, graphql, observability
    ├── @jobs/                 # every BullMQ lane: contracts (QUEUES, payloads, SCHEDULES), producers,
    │                          # processors + handlers; domain modules keep only the logic (ENG-482..488)
    ├── @shared/               # dtos, enums, pagination (paginate, cursors), scalars, validators, utils
    └── <domain>/              # files, app-config, auth, photos, support, users, subscriptions, profiles,
                               # discovery, swipes, matches, safety, chats, moderation, notifications, admin
```

New building blocks start from `pnpm gen api:<target>` (`pnpm gen --help`, ENG-510).

---

## DTO Conventions

Root operations have `dtos/foo-bar.input.ts` / `foo-bar.output.ts`; entity and payload types are
`dtos/<entity>.dto.ts` (`MatchModel` with `@ObjectType('Match')` when the name clashes with Prisma).
Payloads use named fields (`{ message }`, `{ ok }`); lists are cursor pages `{ data, pageInfo }`
built with `paginate()` and `encodeCursor` / `decodeCursor` from `@shared/pagination` (ENG-58..66,
ENG-352).

| Concern       | Type                         | Rule                                                    |
| ------------- | ---------------------------- | ------------------------------------------------------- |
| Calendar days | `CalendarDate` scalar (`YYYY-MM-DD`) | Birthdays and other date-only values (`@db.Date`, ENG-120). Parse in UTC. |
| Instants      | `DateTime`                   | Audit columns and anything with a real clock time (`Timestamptz(6)`, ENG-120). |
| Closed sets   | GraphQL `enum`               | A `packages/core/src/enums` enum registers itself (ENG-546); an API-only enum is registered next to it (ENG-104). Never a bare `String`. |

Time helpers (`DAY_MS`, `addDays`, `addCalendarDays`, …) come from `@repo/core` `lib/time.ts` only
(ENG-90). Never use `new Date(str)` on a calendar day.

---

## Auth & Guards

All guards and guard decorators live in `src/modules/@core/guards/`; the principal types
(`MemberPrincipal`, `StaffPrincipal`) live in `src/modules/@core/auth/principals.ts`.

| Decorator | Caller | `req.user` |
| --------- | ------ | ---------- |
| `@MemberGuard()` | Member access token + live session + current consent (`member-jwt`) | `MemberPrincipal` |
| `@MemberGuardSkipConsent()` | Same, open before consent is accepted | `MemberPrincipal` |
| `@OptionalMemberGuard()` | Anyone; a valid member token is attached when present | `MemberPrincipal \| undefined` |
| `@PoliciesGuard({ permissions })` | Admin token (`jwt`, `typ: 'admin'`) holding every listed `PermissionKey` | `StaffPrincipal` |
| `@PoliciesGuard()` | Any admin: self-service only (sign-out, me, change password) or ops the spec opens to every admin | `StaffPrincipal` |

`@PoliciesGuard()` composes `UnifiedAuthGuard` (passport) and `PermissionsGuard` (RBAC,
audited denials). A permission that depends on an argument goes through
`AdminAccessService.require(principal, key, operation)`, which audits and throws like the
guard. A resolver class serves one audience (member or staff); ops without a decorator are public.

Admin JWT payload: `{ sub, email, typ: 'admin', sid }` (RS256). The account, its live session and its
role are read on every request, so a disabled admin or a role change applies at once.

---

## Environment Variables

See `.env.example` for all variables. Key groups:

| Group      | Variables |
| ---------- | --------- |
| Server     | `PORT`, `NODE_ENV`, `APP_ENV`, `CORS_ALLOWED_ORIGINS`, `PUBLIC_WEB_URL`, `TRUST_PROXY_HOPS` |
| Database   | `DATABASE_URL` |
| Redis      | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB`, `REDIS_QUEUE_DB` |
| Jobs       | `JOBS_WORKERS` (`on` default, `off` = enqueue only, ENG-488) |
| JWT        | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `JWT_EXPIRES_IN_S` (RS256) |
| Encryption | `APP_ENCRYPTION_KEY` — 2FA secrets |
| Storage    | `S3_*` |
