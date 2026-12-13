# Rust Fullstack Boilerplate

[![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust)](https://www.rust-lang.org)
[![Axum](https://img.shields.io/badge/API-Axum-6f42c1)](https://github.com/tokio-rs/axum)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-6BA539?logo=openapiinitiative&logoColor=white)](https://www.openapis.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-SQLx-4169E1?logo=postgresql&logoColor=white)](https://github.com/launchbadge/sqlx)
[![Nuxt](https://img.shields.io/badge/Web-Nuxt%204-00DC82?logo=nuxt&logoColor=white)](https://nuxt.com)
[![Expo](https://img.shields.io/badge/Mobile-Expo-000020?logo=expo&logoColor=white)](https://expo.dev)
[![Turborepo](https://img.shields.io/badge/Monorepo-Turborepo-EF4444?logo=turborepo&logoColor=white)](https://turbo.build)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Vibe coding ready](https://img.shields.io/badge/vibe%20coding-ready-8A2BE2)](#built-for-vibe-coding-and-ai-agents)
[![AGENTS.md](https://img.shields.io/badge/AGENTS.md-included-blue)](AGENTS.md)

**A production-ready Rust full-stack boilerplate and starter kit**: an Axum REST API (OpenAPI 3.1,
SQLx, PostgreSQL, Redis), a Nuxt 4 web app with an admin dashboard, and an Expo React Native mobile
app, in one Turborepo monorepo with typed clients generated from the API contract.

Use it to start a SaaS, a social or community app, or any product that needs a web app, a mobile
app and an admin console on one Rust backend. It is ready for vibe coding with AI agents. Click **Use this template** to begin.

It ships the foundation (auth with email / phone OTP and Google / Apple / Facebook sign-in, RBAC, users, admin console,
file uploads to S3, app config, support, realtime over WebSocket, push / email notifications,
cache / pub/sub / queue / outbox) and five demo modules a fork can keep or remove: chats, photos,
safety, moderation and store subscriptions. The API is Rust (`apps/rust-api`).

- Product scope, MVP vs later, and business-logic principles: [`SUMMARY.md`](SUMMARY.md)
- Business spec: [`apps/specs/specs/boilerplate/_index.md`](apps/specs/specs/boilerplate/_index.md)
- Conventions (agent entry point): [`CLAUDE.md`](CLAUDE.md); other agents: [`AGENTS.md`](AGENTS.md)
- How to work (setup, spec first, generators, gates, commits): [`docs/workflow.md`](docs/workflow.md)
- Where to find what: [`docs/codebase-summary.md`](docs/codebase-summary.md)

## Built for vibe coding and AI agents

Made to be built with Claude Code, Cursor, Codex, Copilot or any coding agent:

- [`CLAUDE.md`](CLAUDE.md) / [`AGENTS.md`](AGENTS.md): conventions, layout and rules the agent reads first
- Spec first: business rules live in the spec hub with IDs that the code cites
- Gates catch what an agent gets wrong (format, lint, types, structure, contract, i18n)
- Generators and the OpenAPI contract keep the API, web and mobile clients in sync

## Stack

| Layer    | Technology                                                                 |
| -------- | -------------------------------------------------------------------------- |
| API      | Rust · axum · utoipa (OpenAPI 3.1) · sqlx · PostgreSQL                      |
| Web      | Nuxt 4 (Vue 3) · shadcn-vue · Tailwind 4 · Orval: web app, legal pages, admin console |
| Mobile   | Expo SDK 58 · Expo Router · NativeWind · React Native Reusables · Orval     |
| Specs    | Markdown spec hub (React + Vite)                                            |
| Storage  | S3-compatible object storage for files (MinIO in dev)                      |
| Monorepo | Turborepo · pnpm workspaces                                                 |

## Architecture

```mermaid
flowchart LR
  web["Web + admin<br/>Nuxt 4"] -- "Orval client<br/>REST + WebSocket" --> api
  mobile["Mobile<br/>Expo"] -- "Orval client<br/>REST + WebSocket" --> api

  subgraph rust["apps/rust-api (Cargo workspace)"]
    api["bins/api<br/>axum, OpenAPI 3.1"]
    worker["bins/worker<br/>jobs, outbox relay, schedules"]
    cli["bins/cli<br/>openapi, routes, seed"]
    modules["modules/*<br/>auth, users, admin, files,<br/>chats, photos, notifications, ..."]
    infra["infra/*<br/>cache, queue, pubsub, storage,<br/>mailer, push, realtime, ..."]
    api --> modules
    worker --> modules
    modules --> infra
  end

  infra --> pg[(PostgreSQL)]
  infra --> redis[(Redis)]
  infra --> s3[(S3 / MinIO)]
  infra --> smtp[SMTP, push, SMS]
```

`openapi.yaml` is generated from the Rust code and feeds the web and mobile clients. Redis is
optional in development (in-memory drivers). Crate layers and dependency rules:
[`docs/rust-api-architecture.md`](docs/rust-api-architecture.md).

## Structure

```
.
├── apps
│   ├── rust-api     # Rust REST API (port 7001)
│   ├── web          # Nuxt: home, members, chat, photos, profile, legal pages, /admin (port 3001)
│   ├── mobile       # Expo app (iOS / Android)
│   └── specs        # Spec hub, markdown-only (port 3002)
├── packages
│   ├── core                 # @repo/core: enums and constants shared by api, web, mobile
│   ├── email                # @repo/email: transactional email templates (React Email)
│   ├── eslint-config
│   ├── jest-config
│   └── typescript-config
├── docs             # architecture per app, workflow, code standards, design guidelines
├── mockups          # boilerplate-redesign.html: visual reference for web and mobile
└── scripts          # gen/ (pnpm gen), check-*.mjs, lint-spec.mjs, setup.mjs, worker-sync.sh
```

## Prerequisites

- Node.js >= 24 (see `.nvmrc`: v24.22.1)
- pnpm 10 (`packageManager` in `package.json`, 10.34.8); run `corepack enable` once so `pnpm` is that version
- Rust stable via rustup (`apps/rust-api/rust-toolchain.toml`)
- Docker (for Postgres, Redis and Mailpit in dev; MinIO only for the offline fallback)
- For mobile: Expo Go on a device, or Xcode / Android Studio simulators

## Setup

```bash
pnpm run setup                   # `pnpm setup` is a built-in pnpm command
```

`scripts/setup.mjs` copies the `.env.example` files, starts the dev services from
`docker-compose.dev.yml`, installs dependencies, runs `pnpm generate` (core and email
builds, the mail templates, `apps/rust-api/openapi.yaml`, the web and mobile service layers),
applies the sqlx migrations and seeds the local database. Or step by step:

```bash
cp apps/rust-api/.env.example apps/rust-api/.env
docker compose -f docker-compose.dev.yml up -d
pnpm install
pnpm generate
pnpm --filter rust-api db:migrate
pnpm --filter rust-api seed
```

Dev services:

| Service  | Address                 | Credentials                     |
| -------- | ----------------------- | ------------------------------- |
| Postgres | `localhost:5432`        | `user` / `password`, db `boilerplate` |
| Redis    | `localhost:6379`        | none                            |
| Mailpit  | SMTP `localhost:1025`, inbox `localhost:8025` | none                  |

Redis serves the Redis drivers: the cache, pub/sub and queue of the API run in memory unless
`CACHE_DRIVER`, `PUBSUB_DRIVER` and `QUEUE_DRIVER` say `redis` (ENG-587, `docs/rust-api-architecture.md`). Point
`apps/rust-api/.env` at the rest: `DATABASE_URL=postgresql://user:password@localhost:5432/boilerplate?sslmode=disable`.
Every API variable is documented in [`apps/rust-api/.env.example`](apps/rust-api/.env.example).

### Object storage (shared dev MinIO)

Photos, chat media, report evidence and data exports go to the
team's shared dev MinIO (a private bucket: everything is read through signed URLs). The
endpoint and bucket below are placeholders; get the real values and the access keys from the team
lead. In `apps/rust-api/.env`:

```bash
S3_BUCKET=<your-bucket>
S3_ACCESS_KEY_ID=<ask the team lead>        # never commit, never paste in tickets or chat
S3_SECRET_ACCESS_KEY=<ask the team lead>
S3_REGION=us-east-1
S3_ENDPOINT=https://s3.example.com
S3_FORCE_PATH_STYLE=true
S3_PUBLIC_URL=https://s3.example.com
S3_KEY_PREFIX=dev/<your-name>/
```

`S3_KEY_PREFIX` is prepended to every object key by the API (presigned PUT and GET,
copies, deletes) and by the demo seed, so each machine has its own folder in the shared
bucket. The database keeps the unprefixed key, so a database and its objects belong to
one prefix: keep the prefix fixed for a given local database. The server answers CORS for
any origin, so presigned uploads work from the web app on `localhost:3001` and from the
simulators without extra setup.

Offline fallback: start the local MinIO with
`docker compose -f docker-compose.dev.yml --profile local-s3 up -d` (S3 on `localhost:9000`,
console `localhost:9001`, `minioadmin` / `minioadmin`; the `minio-init` job creates the
`boilerplate-photos` bucket) and set `S3_BUCKET=boilerplate-photos`, `S3_ACCESS_KEY_ID=minioadmin`, `S3_SECRET_ACCESS_KEY=minioadmin`,
`S3_ENDPOINT=http://localhost:9000`, `S3_PUBLIC_URL=` and `S3_KEY_PREFIX=`. A physical
phone cannot reach `localhost:9000`, so use the shared MinIO when testing on a device.

## Development

```bash
pnpm dev                         # all apps

pnpm --filter rust-api dev       # API (:7001, docs at /docs, contract at /openapi.yaml) + worker
pnpm --filter web dev            # :3001
pnpm --filter mobile dev         # Expo dev server
pnpm --filter @repo/specs dev    # :3002 spec hub
```

`pnpm dev` and `pnpm --filter rust-api dev` run the API and the worker binary side by side, their
lines prefixed `[api]` and `[worker]`; when one stops, the other stops. The two share jobs and
realtime through Redis, so while `REDIS_URL` (default `redis://localhost:6379/0`, started by
`docker-compose.dev.yml`) answers, both run on the redis drivers (`QUEUE_DRIVER=postgres` is
kept). Without Redis, only `[api]` starts and runs the workers itself. `JOBS_WORKERS=off` always
starts both, on the drivers in `apps/rust-api/.env` (ENG-584).

List every route (method, path, operation id, auth), read from the OpenAPI document built in
process, no database needed:

```bash
pnpm --filter rust-api routes                     # all, sorted by path
pnpm --filter rust-api routes --filter admin      # rows containing "admin"
pnpm --filter rust-api routes --json              # as JSON
```

## Checks

No `build` and no tests in feature work (tests only in test tickets). Before a commit:

```bash
pnpm format && pnpm format:check
pnpm gates:rust                  # the gates of the Rust API (fmt, clippy, check, structure, names, format)
pnpm --filter web check-types
pnpm --filter mobile typecheck
pnpm typecheck:all               # all typechecks plus the lockfile, generated code, i18n, API-client, deps, errors and Rust gates
pnpm lint:names                  # kebab-case file and folder names
```

Which other gate a change needs (i18n, spec, docs, generators): [`docs/workflow.md`](docs/workflow.md).

## Deploy (production)

One image holds the three binaries: `api` (the entrypoint, port 7001), `worker` and `cli`. Build it
from the repository root:

```bash
docker build -f apps/rust-api/Dockerfile -t my-api .
```

Run in this order, with the same env file for each:

```bash
docker run --rm --env-file prod.env --entrypoint /usr/local/bin/cli my-api migrate up   # first, on every release
docker run -d --env-file prod.env -p 7001:7001 my-api --worker=false                   # HTTP
docker run -d --env-file prod.env --entrypoint /usr/local/bin/worker my-api            # jobs and schedules
```

Required in `prod.env` (`APP_ENV=production` refuses to boot and names what is missing):

| Variable | Value |
| -------- | ----- |
| `APP_ENV` | `production` |
| `DATABASE_URL` | Postgres URL |
| `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY` | your own RS256 pair, base64 PEM |
| `AUTH_OTP_SECRET`, `APP_ENCRYPTION_KEY`, `MARKETING_UNSUBSCRIBE_SECRET`, `BAN_LIST_SECRET` | `openssl rand -base64 32`, one each |
| `SMTP_HOST` | your mail provider (plus `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`) |
| `SMS_PROVIDER` | `twilio` (plus the `TWILIO_*` variables) |
| `DEPLOY_MODE` | `cluster` |
| `CACHE_DRIVER`, `PUBSUB_DRIVER`, `QUEUE_DRIVER` | `redis` |
| `REDIS_URL` | Redis URL |

Also set `CORS_ALLOWED_ORIGINS`, `PUBLIC_WEB_URL`, `PUBLIC_API_URL`, the `S3_*` variables (file
uploads) and `TRUST_PROXY_HOPS` (behind a proxy). For one process instead of two, use
`DEPLOY_MODE=single`, drop `--worker=false` and the `worker` container; Redis is then optional.
Every variable is documented in [`apps/rust-api/.env.example`](apps/rust-api/.env.example).

Health check: `GET /up` answers 200 while the process serves; `GET /up?deep=1` answers 503 when the
database does not; `GET /readyz` (database and cache, 503 during shutdown) is for load balancers.

`docker-compose.full-dev-deploy.yaml` with `.env.deploy.example` runs the same services with
Postgres and Redis (e.g. as a Portainer stack).

## License

[MIT](LICENSE)
