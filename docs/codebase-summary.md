# Codebase summary

Entry point for finding your way around the Heart Flint monorepo. Product scope is in
[`SUMMARY.md`](../SUMMARY.md); the agent entry point is [`CLAUDE.md`](../CLAUDE.md); setup and
dev commands are in [`README.md`](../README.md).

## Layout

| Path | What | Read first |
|---|---|---|
| `apps/api` | NestJS + GraphQL (Apollo) + Prisma + Postgres + Redis + BullMQ, port 7001 | [api-architecture.md](api-architecture.md), `src/modules/support`, `src/modules/matches` |
| `apps/web` | Nuxt 4 + shadcn-vue + Tailwind: web app (swipe, matches, chat, profile), public legal pages, admin console under `/admin`, port 3001 | [web-architecture.md](web-architecture.md), `app/features/settings` |
| `apps/mobile` | Expo + Expo Router + NativeWind + React Native Reusables | [mobile-architecture.md](mobile-architecture.md) (same `features` / `shared` / `core` / `graphql` layout as web), `src/features/settings`, `app/settings` |
| `apps/specs` | Spec hub (markdown served by Vite), port 3002 | `specs/heart-flint/_index.md` |
| `packages/core` | Enums, constants and helpers shared by api, web and mobile | `src/index.ts`, `README.md` |
| `packages/email` | Transactional email templates (React Email); renders, never sends | `README.md` |
| `packages/repo-skills` | `pnpm task` (tasks as markdown in `apps/specs/specs/tasks/`), task templates, agent skills `task-plan` / `task-run` / `task-coordinate` | `README.md` |
| `packages/eslint-config`, `jest-config`, `typescript-config` | Shared tooling config | |
| `scripts/` | `gen/` (generators), `check-*.mjs` (gates; `check-strip.mjs` with `strip-terms.mjs` is the fork tool of `new-project.md`), `lint-spec.mjs`, `setup.mjs`, `worker-sync.sh` | [workflow.md](workflow.md) |
| `mockups/` | `heart-flint-redesign.html`, the visual reference for web and mobile | [design-guidelines.md](design-guidelines.md) |

## API modules

Infrastructure modules carry an `@` prefix (`@core`, `@shared`, `@jobs`) and never import a
domain module (`@jobs/processors`, the workers, is the one top-layer exception, ENG-470); every
queue, producer, schedule and worker is in `@jobs` (ENG-482). Domain modules, lowest layer first
(ENG-471): `files`, `app-config` → `auth`, `photos`, `support` → `users` → `subscriptions` →
`profiles` → `discovery` → `swipes` → `matches` → `safety` → `chats` → `moderation` →
`notifications` → `admin`. Prisma has one schema file per module in
`apps/api/prisma/schema/<module>.prisma`.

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
