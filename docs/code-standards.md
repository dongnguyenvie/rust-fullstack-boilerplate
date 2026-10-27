# Code standards

The code standards are the engineering rules in `apps/specs/specs/heart-flint/engineering.md`; this
page only says where each topic lives. Cite the rule ID in code and reviews, not this page.

| Topic | Section of engineering.md | Rules |
|---|---|---|
| Module layout, file suffixes, import aliases | *API module conventions*, *API structure* | ENG-350..356, ENG-470..481 |
| GraphQL operation, payload and page names | *GraphQL naming and pagination* | ENG-58..66 |
| Guards and principals | *API guards* | ENG-67..72 |
| Error codes and `DomainError` | *API errors* | ENG-51..57 |
| Env vars and secrets | *API configuration* | ENG-73..78 |
| Rate limits | *API rate limits* | ENG-81..83 |
| Time zones, time helpers, events, queues and schedules, enums | *API runtime conventions*, *API structure* | ENG-89..91, ENG-102..104, ENG-482..488 |
| Prisma models, columns, enum columns | *Prisma schema* | ENG-120..130 |
| Migrations and seed | *Migrations and seed* | ENG-400..405 |
| Unit and e2e tests | *API tests* | ENG-440..457 |
| Shared limits and enums on clients | *Shared contracts (web)* | ENG-240..242, ENG-320 |
| Client error handling | *Client errors (web and mobile)*, *Web errors* | ENG-95..101, ENG-360..368, ENG-300..307 |
| Web structure, stores, data access | *Web structure*, *Web data access* | ENG-380..386, ENG-410..412, ENG-458..463, ENG-430..433 |
| Web i18n, shell, tokens, UI states | *Web i18n*, *Web app shell*, *Web design tokens*, *Web UI states and formatting* | ENG-84..88, ENG-260..263, ENG-140..146 |
| Mobile structure, UI kit, routes, i18n | *Mobile structure*, *Mobile UI kit and routes*, *Mobile i18n* | ENG-370..393, ENG-490..498, ENG-105..114, ENG-340..345, ENG-150..154 |
| Generators | *Generators* | ENG-510..517 |
| Toolchain, gates, commits, dependencies, docs | *Workflow* | ENG-530..537 |

## Enums in short

The enum rules are the ones agents most often get wrong, so here is the path through them:

- A column with a closed set of values is a Prisma `String` with `@FieldType` pointing at its one TS
  enum, in `@repo/core` when a client or several modules use it, else in the module's
  `*.constants.ts`; `from` names a leaf constants file, never a service (ENG-127, ENG-470).
- An enum a client needs lives in `packages/core/src/enums` (`pnpm gen core:enum`), and the API
  registration and the codegen mapping follow by themselves (ENG-546, ENG-547); an API-only enum is
  registered next to its declaration (ENG-104, ENG-320).
- On web, an enum the schema exposes is imported from `~/graphql`; `@repo/core` is for what the
  schema does not carry (`ErrorCode`, `PermissionKey`, limits) (ENG-241). `Locale` and `RoleName`
  are not mapped by codegen because their stored values differ from their wire names, so clients
  compare them against the generated enum (ENG-320).
- Clients compare enum values through members, never string literals (ENG-320).
