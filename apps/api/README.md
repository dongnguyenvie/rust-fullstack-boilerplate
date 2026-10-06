# Heart Flint API — NestJS Backend

NestJS v11 · GraphQL (Apollo v5, code-first) · REST (Swagger) · Prisma v7 · BullMQ v5 · Redis (ioredis v5)

Product scope: `SUMMARY.md` at the repo root. Business spec: `apps/specs/specs/heart-flint/`.

---

## Quick Start

```bash
docker compose -f docker-compose.dev.yml up -d   # Postgres, Redis, MinIO (repo root)
cp .env.example .env               # defaults match docker-compose.dev.yml
pnpm --filter @repo/core build     # the API consumes the shared packages from dist/
pnpm --filter @repo/email build
pnpm --filter api prisma:generate  # Prisma client + @generated-dto
pnpm --filter api prisma:push      # sync the schema to your local DB (no migrations yet)
pnpm --filter api dev              # start dev server (port 7001)
pnpm --filter api typecheck        # the only gate in the MVP phase
```

REST: `http://localhost:7001/api` · Swagger: `http://localhost:7001/api-docs` · GraphQL: `http://localhost:7001/graphql` · GraphiQL UI: `http://localhost:7001/graphql-ui`

---

## Demo Staff Accounts

Set `SEED_ON_START=true` in `.env` — seeds on app startup (upserts, safe to run
repeatedly). `pnpm --filter api prisma:seed` does the same without the API running.

| Email                      | Password                | Privileges    | Role        |
| -------------------------- | ----------------------- | ------------- | ----------- |
| `admin@heartflint.dev`     | `Admin@2026!Secure`     | `SUPER_ADMIN` | `admin`     |
| `moderator@heartflint.dev` | `Moderator@2026!Secure` | —             | `moderator` |

These are admin-console (staff) accounts. Members are never seeded with a
password: they sign in with OTP or Google / Apple (added by the auth tickets).

Each role grants the permission set declared in `ROLE_PERMISSIONS`
(`packages/core/src/constants/rbac.constant.ts`):

The table mirrors the RBAC table in the spec (`apps/specs/specs/heart-flint/admin.md`).

| Permission | moderator | admin |
| --- | :-: | :-: |
| `user:read`, `user:warn`, `user:suspend`, `content:clear` | ✓ | ✓ |
| `report:read`, `report:resolve`, `photo:review`, `flag:review`, `evidence:read` | ✓ | ✓ |
| `ban_list:read`, `support:read`, `support:reply`, `subscription:read` | ✓ | ✓ |
| `user:read_private`, `user:ban`, `user:restore`, `ban_list:write` |   | ✓ |
| `audit:read`, `app_config:write`, `admin:write` (admins, roles, birthday change) |   | ✓ |

`SUPER_ADMIN` is the only value in the `Privilege` enum; it is a break-glass
flag that bypasses permission checks entirely.

Seeding is best-effort: each step is caught separately, so an unreachable DB
logs and skips instead of aborting the Nest bootstrap. Local dev only — these
credentials are in source control. Keep `SEED_USERS`
(`src/modules/@core/seed/seed.service.ts`) and `DEMO_ACCOUNTS`
(`prisma/seed.ts`) in step with this table.

Sign in via GraphQL:

```graphql
mutation {
  signIn(input: { email: "admin@heartflint.dev", password: "Admin@2026!Secure" }) {
    data {
      accessToken
      user {
        id
        email
        name
      }
    }
  }
}
```

Use the token as `Authorization: Bearer <token>` header for protected endpoints.

---

## Folder Structure

```
prisma/
├── schema/                    # multi-file Prisma schema, one file per domain
│   ├── base.prisma            # datasource + generators
│   ├── users.prisma auth.prisma roles.prisma files.prisma audit.prisma
└── seed.ts                    # `prisma db seed` — RBAC + demo staff
src/
├── app.module.ts              # root module — imports @core, @queue + domain modules
├── app.controller.ts          # GET /api/health
├── main.ts                    # bootstrap (helmet, cors, pipes, swagger, global prefix `api`)
├── @generated-dto/            # GraphQL models generated from the Prisma schema (prisma-nestjs-graphql)
└── modules/
    ├── @core/                 # ── INFRA LAYER (@Global) ─────────────────────────
    │   ├── config/            # env config factory + validation
    │   ├── prisma/ redis/ cache/ logger/ crypto/ s3/ storage/ rate-limit/
    │   ├── guards/            # UnifiedAuthGuard, PermissionsGuard, PoliciesGuard, OptionalAuthGuard
    │   ├── decorators/        # @CurrentUser(), @IdempotencyGuard()
    │   ├── interceptors/ filters/ pipes/
    │   ├── email/             # transactional email transport (stdout stub)
    │   ├── graphql/           # GraphQL module config + health resolver
    │   └── seed/              # SeedModule — permissions, roles, demo staff
    │
    ├── @queue/                # ── BullMQ ────────────────────────────────────────
    │   └── core/              # queue + job name registry (domain queues added per ticket)
    │
    ├── @shared/               # dtos, enums, scalars, validators, utils
    │
    ├── admin/                 # admin audit events + vocabularies
    ├── auth/                  # staff email + password signIn, JwtStrategy (RS256)
    ├── files/                 # presigned S3 upload + confirm
    ├── role/                  # roles + permissions management
    └── two-factor/            # TOTP / email OTP
```

Domain modules from `CLAUDE.md` (`users`, `profiles`, `photos`, `discovery`,
`swipes`, `matches`, `chats`, `safety`, `moderation`, `notifications`,
`subscriptions`, `app-config`, `support`) are added by their own tickets.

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
- **Manual** (`modules/{domain}/dtos/`): Inputs, custom outputs (auth responses, aggregations, pagination wrappers).

```typescript
// Single item — { data: T }
createDataOutput(User, 'GetUserOutput');

// Paginated list — { data: T[], meta: { total, page, limit } }
createPaginatedOutput(User, 'GetUsersOutput');
```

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

JWT payload: `{ sub, email, privileges, roleIds }` (RS256, `JWT_EXPIRES_IN`
default 86400 s; no refresh, no server-side revoke yet). Role assignment
changes take effect at the next login because `roleIds` travel in the token.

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
| Dev        | `SEED_ON_START` (seed demo staff) |
