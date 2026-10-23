# Heart Flint

A Tinder-style dating app. Members build a profile with photos, swipe through
people nearby one card at a time, and when two people both swipe right they
**match** and can chat. Only matched people can message each other.

- Product scope, MVP vs later, and business-logic principles: [`SUMMARY.md`](SUMMARY.md)
- Business spec: [`apps/specs/specs/heart-flint/_index.md`](apps/specs/specs/heart-flint/_index.md)
- Conventions and the multi-worker git workflow: [`CLAUDE.md`](CLAUDE.md)
- Where to find what: [`docs/codebase-summary.md`](docs/codebase-summary.md)

## Stack

| Layer    | Technology                                                                 |
| -------- | -------------------------------------------------------------------------- |
| API      | NestJS · GraphQL (Apollo) · Prisma 7 · PostgreSQL · Redis · BullMQ          |
| Web      | Nuxt 3 (Vue 3) · shadcn-vue · Tailwind: web app, legal pages, admin console |
| Mobile   | Expo · Expo Router · NativeWind · React Native Reusables                    |
| Specs    | Markdown spec hub (React + Vite)                                            |
| Storage  | S3-compatible object storage for photos (MinIO in dev)                      |
| Monorepo | Turborepo · pnpm workspaces                                                 |

## Structure

```
.
├── apps
│   ├── api          # NestJS GraphQL API (port 7001)
│   ├── web          # Nuxt: swipe, matches, chat, profile, legal pages, /admin (port 3001)
│   ├── mobile       # Expo app (iOS / Android)
│   └── specs        # Spec hub, markdown-only (port 3002)
├── packages
│   ├── core                 # @repo/core: enums and constants shared by api, web, mobile
│   ├── email                # @repo/email: transactional email templates (React Email)
│   ├── eslint-config
│   ├── jest-config
│   └── typescript-config
├── docs             # code standards, design guidelines, codebase summary
├── mockups          # heart-flint-redesign.html: visual reference for web and mobile
└── scripts          # setup.mjs, hf-sync.sh, lint-spec.mjs, check-*.mjs
```

## Prerequisites

- Node.js >= 24 (see `.nvmrc`: v24.22.1)
- pnpm 10 (`packageManager` in `package.json`, 10.34.8)
- Docker (for Postgres, Redis and Mailpit in dev; MinIO only for the offline fallback)
- For mobile: Expo Go on a device, or Xcode / Android Studio simulators

## Setup

```bash
pnpm run setup                   # `pnpm setup` is a built-in pnpm command
```

`scripts/setup.mjs` copies the `.env.example` files, starts the dev services from
`docker-compose.dev.yml`, installs dependencies, generates the Prisma client and
applies the migrations and seeds the local database. Or step by step:

```bash
cp apps/api/.env.example apps/api/.env
docker compose -f docker-compose.dev.yml up -d
pnpm install
pnpm --filter api prisma:generate
pnpm --filter api db:migrate
pnpm --filter api seed
```

Dev services:

| Service  | Address                 | Credentials                     |
| -------- | ----------------------- | ------------------------------- |
| Postgres | `localhost:5432`        | `user` / `password`, db `heart_flint` |
| Redis    | `localhost:6379`        | none                            |
| Mailpit  | SMTP `localhost:1025`, inbox `localhost:8025` | none                  |

Point `apps/api/.env` at them: `DATABASE_URL=postgresql://user:password@localhost:5432/heart_flint?schema=public`.
Every API variable is documented in [`apps/api/.env.example`](apps/api/.env.example).

### Object storage (shared dev MinIO)

Photos, videos, voice notes, chat media, report evidence and data exports go to the
shared dev MinIO at `https://s3.example.com`, bucket `heart-flint-photos` (private:
everything is read through signed URLs). In `apps/api/.env`:

```bash
S3_BUCKET=heart-flint-photos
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
bucket) and set `S3_ACCESS_KEY_ID=minioadmin`, `S3_SECRET_ACCESS_KEY=minioadmin`,
`S3_ENDPOINT=http://localhost:9000`, `S3_PUBLIC_URL=` and `S3_KEY_PREFIX=`. A physical
phone cannot reach `localhost:9000`, so use the shared MinIO when testing on a device.

## Development

```bash
pnpm dev                         # all apps

pnpm --filter api dev            # :7001, GraphiQL at /graphql-ui
pnpm --filter web dev            # :3001
pnpm --filter mobile dev         # Expo dev server
pnpm --filter @repo/specs dev    # :3002 spec hub
```

## Checks

MVP phase: no tests and no build in the workflow. The gate is typecheck of the
apps you touched:

```bash
pnpm --filter api typecheck
pnpm --filter web check-types
pnpm --filter mobile typecheck
pnpm typecheck:all               # all of the above (builds @repo/core first)
pnpm lint:names                  # kebab-case file and folder names
```

## Deploy

`docker-compose.full-dev-deploy.yaml` with `.env.deploy.example` builds the API
image, pushes it to Docker Hub and runs it with Postgres and Redis (e.g. as a
Portainer stack). The production hosting decision belongs to the launch milestone.
