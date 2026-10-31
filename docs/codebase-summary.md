# Codebase summary

Entry point for finding your way around the Heart Flint monorepo. Product scope is in
[`SUMMARY.md`](../SUMMARY.md); the agent entry point is [`CLAUDE.md`](../CLAUDE.md); setup and
dev commands are in [`README.md`](../README.md).

## Layout

| Path | What | Read first |
|---|---|---|
| `apps/api` | Go: Gin + huma (OpenAPI 3.1) + GORM + Postgres + goose, port 7001 | [api-architecture.md](api-architecture.md), `apps/api/README.md`, `module/support`, `module/matches` |
| `apps/web` | Nuxt 4 + shadcn-vue + Tailwind: web app (swipe, matches, chat, profile), public legal pages, admin console under `/admin`, port 3001 | [web-architecture.md](web-architecture.md), `app/features/settings`, `app/core/api` |
| `apps/mobile` | Expo + Expo Router + NativeWind + React Native Reusables | [mobile-architecture.md](mobile-architecture.md) (same `features` / `shared` / `core` layout as web, `core/api` = the Orval service layer), `src/features/settings`, `app/settings` |
| `apps/specs` | Spec hub (markdown served by Vite), port 3002 | `specs/heart-flint/_index.md` |
| `packages/core` | Enums, constants and helpers shared by web, mobile and email (the Go API mirrors the enums and error codes it uses) | `src/index.ts`, `README.md` |
| `packages/email` | Transactional email templates (React Email); renders, never sends | `README.md` |
| `packages/repo-skills` | `pnpm task` (tasks as markdown in `apps/specs/specs/tasks/`), task templates, agent skills `task-plan` / `task-run` / `task-coordinate` | `README.md` |
| `packages/eslint-config`, `jest-config`, `typescript-config` | Shared tooling config | |
| `scripts/` | `gen/` (generators), `check-*.mjs` (gates; `check-strip.mjs` with `strip-terms.mjs` is the fork tool of `new-project.md`), `lint-spec.mjs`, `setup.mjs`, `worker-sync.sh` | [workflow.md](workflow.md) |
| `mockups/` | `heart-flint-redesign.html`, the visual reference for web and mobile | [design-guidelines.md](design-guidelines.md) |

## API modules

`apps/api/module/<name>/` holds one domain module each: `admin`, `appconfig`, `auth`, `chats`,
`discovery`, `files`, `matches`, `moderation`, `notifications`, `photos`, `profiles`, `realtime`,
`safety`, `subscriptions`, `support`, `swipes`, `users` (ENG-350). Infrastructure is not a module:
`component/<x>/` (cache, queue and pubsub with memory and Redis drivers, the events outbox, realtime hub, mailer, push, uploads, ...), `common/`,
`middleware/` and `internal/{config,platform,enum}` never import a module (ENG-470).
`internal/app/modules.go` is the one list that builds the modules and wires the interfaces they
consume (ENG-473, ENG-571); `DEPLOY_MODE` single or cluster picks one process or `cmd/api --worker=false` beside `cmd/worker` on Redis (ENG-488). Tables are in `apps/api/migrations/` (goose SQL), the entities in each
module's `model/`.

## What to read for what

| Question | Read |
|---|---|
| What are we building, what is MVP | [`SUMMARY.md`](../SUMMARY.md) |
| Exact business rules of a feature | `apps/specs/specs/heart-flint/` (start at `_index.md`) |
| Engineering rules with IDs | `apps/specs/specs/heart-flint/engineering.md`, topic index in [`code-standards.md`](code-standards.md) |
| Where code goes in an app, and why | [`api-architecture.md`](api-architecture.md), [`web-architecture.md`](web-architecture.md), [`mobile-architecture.md`](mobile-architecture.md) |
| How to start a task, gates, commits, dependencies | [`workflow.md`](workflow.md) |
| Web theming and design tokens | [`design-guidelines.md`](design-guidelines.md) |
| Open tasks, planning a feature, working a ticket | `apps/specs/specs/tasks/`, `pnpm task list`, `/tasks` in the spec hub, [`workflow.md`](workflow.md) §2 |
| Working as one of several workers: solo (syncing to `master`) or on a coordinated plan branch | [`workflow.md`](workflow.md) *Sync with other workers*, `scripts/worker-sync.sh` |
| Starting a new project from this repo (clone, strip the business, rename, first plan) | [`new-project.md`](new-project.md), `pnpm check:strip` |
