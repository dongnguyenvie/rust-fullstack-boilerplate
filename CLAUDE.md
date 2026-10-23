# Heart Flint monorepo

Tinder-style dating app. Product scope and business-logic principles:
`SUMMARY.md`. Business spec: `apps/specs/specs/heart-flint/` (start at `_index.md`).
Tickets: Linear project `heart-flint`, team `NOL`.

Everything in this repo is Heart Flint. Its infrastructure (auth, `@core`, queues,
tooling) began as a fork of an unrelated codebase whose domain was removed; do not
bring code from outside the Heart Flint spec back in. Real money goes through the
app stores (SUMMARY.md principle 7), so there is no payment-processor code.

## Apps

| Path | What |
|---|---|
| `apps/api` | NestJS + GraphQL (Apollo) + Prisma 7 + Postgres + Redis + BullMQ, port 7001 |
| `apps/web` | Nuxt 4 + shadcn-vue + Tailwind: web version of the app (swipe, matches, chat, profile), public legal pages, admin console |
| `apps/mobile` | Expo (latest SDK) + Expo Router + NativeWind + React Native Reusables |
| `apps/specs` | Spec hub (markdown), port 3002 |
| `packages/core` | Shared enums and constants used by api, web and mobile |

## Naming

- Folders and files are kebab-case (`.ls-lint.yml` enforces it; run `pnpm lint:names`).
- API infrastructure modules carry an `@` prefix: `@core`, `@shared`, `@queue`.
- API domain modules are kebab-case, plural where the noun counts:
  `auth`, `users`, `profiles`, `photos`, `discovery`, `swipes`, `matches`, `chats`,
  `safety`, `moderation`, `notifications`, `subscriptions`, `app-config`, `support`, `files`, `admin`.
- One module per folder: `<name>.module.ts`, `<name>.service.ts`, `<name>.resolver.ts`,
  `dtos/`. Match the style of `@core` and `auth`.
- Prisma: one schema file per API module in `apps/api/prisma/schema/<module>.prisma`;
  `base.prisma` (generators, datasource) is the only other file. Models PascalCase singular,
  tables and columns snake_case via `@@map` / `@map`. Full rules: engineering.md *Prisma schema* (ENG-120..130).
  No cross-module foreign keys: a new model is listed in `users/user-data.registry.ts`
  (`pnpm --filter api check:user-data`).
- Web (Nuxt 4, srcDir `apps/web/app/`): `pages → views → features → shared → core`. A page only renders
  `views/<same path>/view.vue`; features are imported only through `~/features/<x>` (their `index.ts`);
  no auto-imports, every file imports what it uses. New page / feature: `pnpm gen:page` / `pnpm gen:feature`.
  `pnpm check:web-structure` (in `typecheck:all`) enforces it; map and reasons in `docs/web-architecture.md`.
  GraphQL documents only in `apps/web/app/features/<feature>/graphql/*.graphql` (app-wide ones in
  `app/core/graphql/documents/`, ENG-131); codegen writes `app/graphql/__generated__/`, app code imports `~/graphql`. No inline `graphql(`/`gql`
  documents and no hand-written payload types (`pnpm check:graphql`, part of `typecheck:all`).
  Only public pages get a `/vi/` prefix: every new `/app/**` or `/admin/**` page needs an
  entry set to `false` under `i18n.pages` in `apps/web/nuxt.config.ts`.
- Mobile: routes in `apps/mobile/app/`; feature code in `apps/mobile/src/features/<feature>/`;
  shared UI in `apps/mobile/src/components/ui/` (React Native Reusables).
- UI text is never hard-coded: EN and VI translation keys, default locale EN.

## GraphQL naming

Full rules: `apps/specs/specs/heart-flint/engineering.md` (ENG-58..66).

- Root operation `fooBar(input: FooBarInput!): FooBarOutput`; files `dtos/foo-bar.input.ts` / `foo-bar.output.ts`.
  Payloads use named fields (`{ message }`, `{ ok }`), pages are `{ data, pageInfo }`. No `@deprecated` aliases.
- `Output` is only for root payloads; entity types use the plain noun (`Match`). A class that collides with a Prisma
  type is `MatchModel` with `@ObjectType('Match')`.
- Staff-only operations start with `admin`. Paging uses `paginate()` and `encodeCursor` / `decodeCursor` from `@shared/pagination`.
- Clients never send GraphQL as a string: use a codegen document (`print()` it in server routes).
- `pnpm check:dto` lists operations that break the convention; it is part of `typecheck:all` and must stay at 0.

## Speed rules (MVP phase)

- Format with `pnpm format` before committing (Prettier, config in `packages/eslint-config/prettier-base.js`;
  markdown is excluded because Prettier breaks spec tables). `pnpm format:check` must pass.
- No `build`; tests only in test tickets (below). The only gate is typecheck of the apps you touched:
  - api: `pnpm --filter api typecheck`
  - web: `pnpm --filter web check-types`
  - mobile: `pnpm --filter mobile typecheck`
  - email: `pnpm --filter @repo/email check-types`
  - all four at once: `pnpm typecheck:all` (builds `@repo/core` first).
- Tests (API only, ENG-440..446): feature work still gates on `typecheck:all`. A test ticket gates on
  `pnpm --filter api test` (`pnpm verify` = typecheck:all + tests). Specs sit next to the file as
  `<name>.spec.ts`, use the toolkit in `apps/api/test/` (`@test/index`), and touch no network or real DB.
- One `react` / `react-dom` / `@types/react` / `@types/react-dom` version for the whole workspace, pinned in
  `pnpm-workspace.yaml` `overrides` (pnpm 10 ignores `pnpm.*` in `package.json`). Bump it there, never per package.
  Dependency build scripts run only for the packages in `onlyBuiltDependencies` in the same file.
- Toolchain: Node 24.22 (`.nvmrc`), pnpm 10 (`packageManager` in root `package.json`).
- Schema changes are migrations (ENG-400): edit `prisma/schema/*.prisma`, run
  `pnpm --filter api db:migrate -- --name <what>` against your local DB, commit the new
  `apps/api/prisma/migrations/` folder with the schema change. Never `prisma db push`.
  Fresh DB: `pnpm --filter api db:migrate && pnpm --filter api seed`. Two workers adding a
  migration at once is fine (timestamped folders); after a rebase conflict in the schema, regenerate yours.
- Spec first: if your ticket changes behaviour that the spec does not describe, add or fix
  the spec section in the same commit.

## Working as a worker (several agents on several machines, one git origin)

`origin` is the shared git remote every worker clones from and pushes to (the self-hosted
bare repo used during the MVP build is gone; the code now lives on GitHub). `master` is the
integration branch. Each worker machine has its own clone and its own branch `worker-<n>`.

1. Before starting a ticket: `git fetch origin && git rebase origin/master`, then
   `pnpm install` if `pnpm-lock.yaml` changed, then
   `pnpm --filter @repo/core build && pnpm --filter @repo/email build && pnpm --filter api prisma:generate`
   (typecheck and `schema:generate` resolve these packages from their `dist`).
2. Commit as you go. Message: `<area>: <what>` (e.g. `api(matches): create match once on mutual like`),
   and end it with the Linear key on its own line (`NOL-123`). No Co-Authored-By or AI attribution lines.
3. When the ticket is done and `pnpm typecheck:all` passes (and `pnpm lint:spec` reports no duplicate if you edited spec rules): `scripts/hf-sync.sh`. It rebases your
   branch on `origin/master` and pushes it to `master`, retrying when another worker pushed first.
4. On a rebase conflict, resolve it keeping both sides' intent. For `pnpm-lock.yaml`,
   take either side then run `pnpm install` and commit the result. Then rerun `scripts/hf-sync.sh`.
5. If you add a dependency with native code to `apps/mobile`, say so in your report: the
   dev client must be rebuilt (`npx expo run:ios`) before the app loads again.
6. Stay inside the files your ticket owns. If you must touch shared wiring
   (`app.module.ts`, `packages/core`, root config), keep the change minimal so others
   can rebase over it.
