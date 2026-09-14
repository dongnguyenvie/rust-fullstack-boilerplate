# Codebase summary

Entry point for finding your way around the Heart Flint monorepo. Product scope
is in [`SUMMARY.md`](../SUMMARY.md); conventions and the worker workflow are in
[`CLAUDE.md`](../CLAUDE.md); setup and commands are in [`README.md`](../README.md).

## Layout

| Path | What | Read first |
|---|---|---|
| `apps/api` | NestJS + GraphQL (Apollo) + Prisma + Postgres + Redis + BullMQ, port 7001 | `src/modules/@core`, `src/modules/auth` |
| `apps/web` | Nuxt 3 + shadcn-vue + Tailwind: web app (swipe, matches, chat, profile), public legal pages, admin console under `/admin`, port 3001 | `modules/<feature>/`, `pages/` |
| `apps/mobile` | Expo + Expo Router + NativeWind + React Native Reusables | `app/` (routes), `src/features/<feature>/` |
| `apps/specs` | Spec hub (markdown served by Vite), port 3002 | `specs/heart-flint/_index.md` |
| `packages/core` | Enums and constants shared by api, web and mobile | `src/index.ts` |
| `packages/api` | Shared API contracts | |
| `packages/email` | Transactional email templates (React Email) | |
| `packages/dev-coordination` | File-ownership protocol for several people on one branch (mirrored in `docs/dev-coordination/`) | |
| `packages/eslint-config`, `jest-config`, `typescript-config` | Shared tooling config | |

## API modules

Infrastructure modules carry an `@` prefix (`@core`, `@shared`, `@queue`). Domain
modules are kebab-case: `auth`, `users`, `profiles`, `photos`, `discovery`,
`swipes`, `matches`, `chats`, `safety`, `moderation`, `notifications`,
`subscriptions`, `app-config`, `support`, `admin`. Prisma has one schema file
per domain in `apps/api/prisma/schema/<module>.prisma`.

## What to read for what

| Question | Read |
|---|---|
| What are we building, what is MVP | [`SUMMARY.md`](../SUMMARY.md) |
| Exact business rules of a feature | `apps/specs/specs/heart-flint/` |
| Naming, module layout, commit and sync rules | [`CLAUDE.md`](../CLAUDE.md) |
| Code conventions (enums, GraphQL) | [`code-standards.md`](./code-standards.md) |
| Web theming and design tokens | [`design-guidelines.md`](./design-guidelines.md) |
| Splitting work between people on one branch | [`dev-coordination/`](./dev-coordination/README.md) |

## Enum vocabularies

Closed values that are stored in the database or exposed in GraphQL are modeled
as TypeScript enums. Shared API/web/mobile vocabularies live in `packages/core`;
API-local vocabularies live beside their module in pure files
(`<module>/*-vocabulary.ts`).

`@FieldType` tells the generated GraphQL models which enum to expose. On the
web, GraphQL responses use generated enum member names while `@repo/core` keeps
the stored values; when the two differ, UI code compares wire data to the
generated GraphQL enum, not to `@repo/core`.
