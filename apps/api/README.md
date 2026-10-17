# Heart Flint API — NestJS Backend

NestJS v11 · GraphQL (Apollo v5, code-first) · REST (Swagger) · Prisma v7 · BullMQ v5 · Redis (ioredis v5)

Product scope: `SUMMARY.md` at the repo root. Business spec: `apps/specs/specs/heart-flint/`.

---

## Quick Start

```bash
cp .env.example .env               # defaults match docker-compose.dev.yml (set ADMIN_EMAIL / ADMIN_PASSWORD for the first admin)
docker compose -f docker-compose.dev.yml up -d   # from the repo root: Postgres, Redis, Mailpit
                                                 # add `--profile local-s3` for a local MinIO (see the compose file for the S3_* values)
pnpm install
pnpm --filter @repo/core build     # the API consumes the shared packages from dist/
pnpm --filter @repo/email build
pnpm --filter api prisma:generate  # Prisma client + @generated-dto
pnpm --filter api db:migrate       # apply prisma/migrations to the local database
pnpm --filter api seed             # legal v1, app config, first admin; SEED_DEMO=true adds demo members
pnpm --filter api dev              # start dev server (port 7001)
pnpm --filter api typecheck        # the only gate in the MVP phase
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

```
prisma/
├── migrations/                # baseline + every later change (ENG-400)
├── schema/                    # multi-file Prisma schema: base.prisma + one file per module
├── seed.ts                    # `pnpm seed` — legal v1, app config, first admin, optional demo members
└── seed/                      # admin.ts, demo-members.ts
src/
├── app.module.ts              # root module — imports @core, @queue + domain modules
├── app.controller.ts          # GET /api/health
├── main.ts                    # bootstrap (helmet, cors, pipes, swagger, global prefix `api`)
├── @generated-dto/            # GraphQL models generated from the Prisma schema (prisma-nestjs-graphql)
└── modules/
    ├── @core/                 # infra (@Global): config, prisma, redis, cache, logger, crypto, s3,
    │                          # rate-limit, auth, guards, decorators, interceptors, filters, errors,
    │                          # email (SMTP transport), graphql, observability
    ├── @queue/                # BullMQ: queue + job registry (core/) and one processor folder per module
    ├── @shared/               # dtos, enums, pagination (paginate, cursors), scalars, validators, utils
    └── <domain>/              # auth, users, profiles, photos, discovery, swipes, matches, chats,
                               # safety, moderation, notifications, subscriptions, app-config,
                               # support, files, admin
```

### Layer Rules

| Prefix      | Role                                                  |
| ----------- | ----------------------------------------------------- |
| `@core/`    | Cross-cutting infra (auth guards, DB, cache, logging) |
| `@queue/`   | Queue infrastructure (BullMQ)                         |
| `@shared/`  | Shared DTOs, enums, utilities                         |
| `{domain}/` | Feature modules (no `@` prefix)                       |

- `@core` is `@Global()` — never import `PrismaModule`/`RedisModule` directly in feature modules.
- Feature modules inject what they need via constructor.

---

## DTO Conventions

- **Generated** (`@generated-dto/`): Prisma models auto-generated as GraphQL `@ObjectType()`. Use directly for responses.
- **Manual** (`modules/{domain}/dtos/`): `foo-bar.input.ts` / `foo-bar.output.ts` per root operation.

Payloads use named fields (`{ message }`, `{ ok }`); lists are cursor pages `{ data, pageInfo }`
built with `paginate()` and `encodeCursor` / `decodeCursor` from `@shared/pagination` (ENG-58..66).

| Concern       | Type                         | Rule                                                    |
| ------------- | ---------------------------- | ------------------------------------------------------- |
| Calendar days | `Date` scalar (`YYYY-MM-DD`) | Birthdays and other date-only values. Parse in UTC.     |
| Instants      | `DateTime`                   | Audit columns and anything with a real clock time.      |
| Closed sets   | GraphQL `enum`               | Registered in `@shared/enums/register-graphql-enums.ts`. Never a bare `String`. |

Date handling uses `dayjs` with the `utc` plugin — see
`modules/@shared/utils/date.util.ts`. Never use `new Date(str)` on a calendar day.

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
| JWT        | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `JWT_EXPIRES_IN` (RS256) |
| Encryption | `APP_ENCRYPTION_KEY` — 2FA secrets |
| Storage    | `S3_*` |
