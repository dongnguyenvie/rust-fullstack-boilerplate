# @repo/core

Enums, constants and small pure helpers shared by `apps/api`, `apps/web` and
`apps/mobile`. One vocabulary, one place: a value stored in the database or sent
over GraphQL is defined here once and imported everywhere.

> Compiled package: `tsc` writes `dist/`, which is what the apps import. Run
> `pnpm --filter @repo/core build` after a change (`pnpm typecheck:all` does it first).

```bash
pnpm --filter @repo/core build   # src/ → dist/
pnpm --filter @repo/core dev     # watch mode
```

## Usage

```ts
import { ErrorCode, SubscriptionTier, TIER_ENTITLEMENTS, dayjs } from '@repo/core';
// dayjs comes pre-configured with its plugins (utc, timezone, …)
```

## Structure

```
packages/core/src/
├── constants/   # one file per domain: auth, chat, discovery, match, profile, rbac,
│                # safety, subscription, support, error-code, analytics-event…
├── enums/       # one file per domain: member, profile, photo, swipe, chat, moderation,
│                # safety, subscription, permission, role-name… Every export is an enum
│                # (or a subset const object): the API registers each one for GraphQL
│                # and both codegens map it (ENG-546, ENG-547)
├── lib/         # dayjs (utc, timezone, …), time, text-rules and sms-sandbox helpers
└── index.ts     # barrel export, plus `CoreEnums` = the whole enums/ barrel
```

## Rules

- **No framework code**: no NestJS, Vue, React or Node built-ins. It runs in the
  API, the browser and React Native.
- **No side effects**, except `lib/dayjs.ts`, which extends its plugins on import.
- Every error code lives in `ErrorCode` (`constants/error-code.constant.ts`, ENG-52).
- Business rules that are numbers (quotas, limits, durations) are named constants here,
  referenced by the spec rule that defines them.
