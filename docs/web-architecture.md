# Web architecture

How `apps/web` (Nuxt 4.6, Vue 3.5, Vite 8, Tailwind 4, shadcn-vue, Pinia, villus) is laid out and
what may import what. The rules with IDs live in `apps/specs/specs/heart-flint/engineering.md`
*Web structure* (ENG-380..386, ENG-410..412, ENG-458..463), *Web data access* (ENG-430..433),
*Web errors* (ENG-300..307), *Web i18n* (ENG-84..88), *Web app shell* (ENG-260..263) and *Web
design tokens* (ENG-140..142); this page is the map and the reasons.

## Layout

```
apps/web/
  app/                      srcDir, `~` = app/
    pages/                  routes only: definePageMeta + params → one view
    views/                  one folder per page, same path
      admin/users/[id]/
        view.vue            the screen behind pages/admin/users/[id].vue
        profile-tab.vue     parts only this screen uses
    features/<feature>/     one product feature
      index.ts              public API: the only thing outside code imports
      components/ composables/
      <feature>-store.ts  <feature>-types.ts  <topic>.ts
    shared/                 no domain
      ui/                   shadcn-vue parts (CLI output, PascalCase files)
      components/ composables/ utils/
    core/                   infrastructure: graphql, session, analytics, events,
                            navigation (ROUTES), shell stores, runtime config
    layouts/                Nuxt layouts
    shell/                  parts only layouts use (rail, tab bar, headers, admin sidebar)
    graphql/<api-module>/   documents per API module: queries, mutations, subscriptions,
                            fragments .graphql; __generated__/ (codegen) + index.ts
    middleware/ plugins/ assets/
    app.vue error.vue
  server/                   Nitro routes and plugins
  i18n/ public/ nuxt.config.ts codegen.ts
```

`app/shared/` is the app's folder for code without a domain. It is not Nuxt 4's root `shared/`
(`#shared`, code for both app and server), which this app does not use.

Read `features/settings` (composables over villus, one per screen area) and `features/support` (a
`*-api.ts` topic file for a page without villus) before adding a feature.

## Layers

```
pages → views → features → shared → core
layouts → shell ↗
```

- A page imports only `#imports`, `vue`, `ROUTES` (for `definePageMeta`) and its own view (R1).
- A view never imports another view folder and never runs a GraphQL operation (R2).
- Outside a feature, only its barrel `~/features/<x>` is imported (R4). Exceptions are listed in
  `ALLOW_DEEP` in `scripts/check-web-structure.mjs`: `features/admin/ag-grid` and
  `features/admin/components/data-grid.vue` carry AG Grid (~670 kB) and an import side effect, so
  they stay out of the admin barrel. Nitro code in `server/` imports a feature's `.ts` files by path,
  because a barrel also re-exports `.vue` files.
- `shared/` and `core/` import no feature, view or shell part; features import no view (R5).
- The feature graph is one-way (R5). When a lower feature has to tell a higher one something,
  it raises an event on `core/events/app-events.ts`; the owner declares the event next to its
  types by augmenting `AppEvents`:

  ```ts
  // features/safety/safety-types.ts
  declare module '~/core/events/app-events' {
    interface AppEvents {
      'user.blocked': { userId: string };
    }
  }
  // safety/components/host.vue:   emitAppEvent('user.blocked', { userId });
  // chat/composables/use-message-events.ts: onAppEvent('user.blocked', ({ userId }) => …);
  ```

  UI that combines features is composed one level up: the matches sidebar exposes a
  `messages` slot that the app layout fills with the chat list.

## Imports

Nothing is auto-imported or auto-registered (`imports.autoImport: false`,
`components.dirs: []`), so every file says where its names come from (R6):

| Name | From |
|---|---|
| `ref`, `computed`, `watch`, `onMounted`, `nextTick` | `'vue'` |
| `useRoute`, `useHead`, `navigateTo`, `definePageMeta`, `useI18n`, `useLocalePath`, `useRuntimeConfig` | `'#imports'` |
| `defineStore`, `storeToRefs` | `'pinia'` |
| `NuxtLink`, `NuxtPage`, `NuxtLayout`, `ClientOnly` | `'#components'` |
| shadcn parts | `'~/shared/ui/<part>'` (`import { Button } from '~/shared/ui/button'`) |
| other components | default import of the `.vue` file, PascalCase (`import SharedSpinner from '~/shared/components/spinner.vue'`) |
| a feature's API | `'~/features/<x>'` |
| documents, generated types, schema enums | `'~/graphql'` (ENG-131, ENG-241) |

`$t` / `$te` and `<i18n-t>` in templates are vue-i18n globals, and `$fetch` is a Nuxt global (never
import it from `.nuxt/fetch`). Nitro keeps its own auto-imports (`defineEventHandler`, `readBody`);
`useRuntimeConfig` and `defineNitroPlugin` come from `'#imports'`.

## Where code goes

| Kind of code | Place | Rule |
|---|---|---|
| A route | `pages/<path>.vue`, thin | ENG-460 |
| A screen | `views/<path>/view.vue` + its parts | ENG-461 |
| A component used by one page | next to that page's `view.vue` | ENG-462 |
| A component used by two pages, with a domain | `features/<x>/components/`, exported from the barrel | ENG-462 |
| A component with no domain | `shared/components/`; a primitive: `shared/ui/`; only layouts: `shell/` | ENG-462, ENG-263 |
| A GraphQL operation | `graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql` (`pnpm gen web:graphql <operation>`) | ENG-131, ENG-430 |
| Running it | a feature composable (villus), an admin `adminRequest`, or `apiRequest` where villus is absent | ENG-386, ENG-431 |
| State shared beyond one component | `features/<x>/<x>-store.ts` (Pinia, options syntax) | ENG-410..412 |
| A failure | `ApiFailure`, shown through `useErrorMessage(ns)` | ENG-301..303 |
| A route path | `ROUTES` in `core/navigation/routes.ts` | ENG-385 |
| UI text | `i18n/locales/en.json` + `vi.json`, namespace = feature folder in camelCase | ENG-84..88 |
| A date or duration | `useFormat()` / `formatDuration` | ENG-143, ENG-144 |
| A colour or size | a Tier 2 token or named step (`docs/design-guidelines.md`) | ENG-140, ENG-141 |

## Routes

`ROUTES` (`core/navigation/routes.ts`) builds every path through `page('/admin/users')` or
`pageWith('/admin/users/:id()')`, typed by the paths the typed router (`experimental.typedPages`)
generates from `app/pages`. A typo or a removed page fails `check-types`. `localePath` takes
`{ path: ROUTES.public.<x> }`. Only public pages get a `/vi/` prefix: every `/app/**` and `/admin/**`
page has an entry set to `false` under `i18n.pages` in `nuxt.config.ts` (`gen:page` adds it).

## GraphQL

Documents are grouped by **API module**, not by feature: `app/graphql/<api-module>/` mirrors
`apps/api/src/modules/<api-module>/`, with `queries.graphql`, `mutations.graphql`,
`subscriptions.graphql` and `fragments.graphql` inside. To see everything the web calls on `chats`,
open `app/graphql/chats/`. Several features may run documents of one module (`admin` and
`admin-queues` both use `moderation`), which is why the documents do not live in a feature.
A document nobody runs fails `check:graphql`, so the folder is exactly the API surface the web uses.
Codegen writes one output, `app/graphql/__generated__/` (gitignored, rebuilt by `pnpm generate`,
ENG-545), and everything imports `~/graphql` (ENG-131). No inline `graphql(` / `gql` documents and no hand-written
payload types (`pnpm check:graphql`); the member client has no cache, so composables expose
`refresh()` / `loadMore()` (ENG-433). After a document changes: `pnpm --filter web codegen`.

## Generators

```sh
pnpm gen:page admin/users/[id] --layout admin --feature admin-users --title "User"
pnpm gen:feature promo-banner
pnpm gen web:admin-page badges --permission SUPPORT_READ --icon Award
pnpm gen web:graphql submitSupportRequest
pnpm gen web:composable support use-submit-support-request --operation SubmitSupportRequest
```

`gen:page` (alias of `gen web:page`) writes the page and its view, adds `i18n.pages` (`false`) for
app, admin, sign-in and onboarding routes, the title key in `en.json` / `vi.json` (the VI copy is
marked `(cần dịch)` for translation) and a `ROUTES` entry. `gen:feature` (alias of
`gen web:feature`) writes the barrel, `<name>-types.ts` and the `components/`, `composables/`
folders. `web:admin-page` adds a console area on top: `features/admin-<area>`, the page,
`nav.admin.<key>` and an `ADMIN_NAV` entry under a `PermissionKey` (ENG-384). `web:graphql` builds
the document of an existing API operation from `apps/api/schema.gql` into
`graphql/<api-module>/<kind>.graphql`, the module being the one whose resolver declares the field.
`web:composable` writes `composables/use-<name>.ts`; with `--operation` it runs that document in the
villus style of ENG-433 (a page with `fetchOnMount: false`, `refresh()` and `loadMore()`, `--get` for a
one-shot `get()`), or with `adminRequest` in a console area, and `--export` adds it to the barrel. Every target refuses to
overwrite, takes `--dry` and `--help`, and prints follow-ups under `next:` (ENG-510..515).

## Gates

| Command | Checks |
|---|---|
| `pnpm --filter web check-types` | the web part of `check:graphql` and `check:web-structure`, then `nuxt typecheck` (typed routes included) |
| `pnpm check:web-structure` | R1 page, R2 view, R4 barrel, R5 layers and feature cycles, R6 tag ↔ import (ENG-463) |
| `pnpm check:graphql` | documents only in `graphql/<api-module>/<kind>.graphql`, the right kind per file, no unused document, no inline documents, no `cachePolicy`, refetch vocabulary (ENG-131, ENG-433) |
| `pnpm check:deps` | every web dependency is used (ENG-262) |
| `pnpm check:errors` | no quoted error code outside the constants (ENG-307) |
| `pnpm check:i18n` | EN / VI parity, unknown or unreferenced keys, bare template text, messages that do not compile (a bare `@` is written `{'@'}`) (ENG-84..88) |
| `pnpm lint:names` | kebab-case under `apps/web/app` and `apps/web/server` |
| `pnpm --filter web lint` | ESLint on `.ts` and `.vue` (`vue/no-undef-components`, …) |

`pnpm typecheck:all` runs the first six; `lint:names` and `lint` are run on their own.

## Worked examples

### Add a page

1. Spec rule first (`apps/specs/specs/heart-flint/<area>.md`).
2. `pnpm gen:page app/settings/badges --layout app --feature settings --title "Badges"` writes
   `pages/app/settings/badges.vue`, `views/app/settings/badges/view.vue`, the title key in both
   locales, `ROUTES` and `i18n.pages`.
3. Build the screen in `view.vue`; parts only it uses sit next to it.
4. `pnpm check:i18n`, `pnpm --filter web check-types` (it runs `check:web-structure` too).

### Add a query to a feature

1. The API operation exists (`docs/api-architecture.md`).
2. `pnpm gen web:graphql myBadges` (writes `graphql/<api-module>/queries.graphql`), then
   `pnpm --filter web codegen`.
3. A composable in `features/settings/composables/use-badges.ts`
   (`pnpm gen web:composable settings use-badges --operation MyBadges` starts it) runs it with villus
   and returns state, `refresh()` and an `ApiFailure | null` (ENG-302, ENG-433):

   ```ts
   const query = useQuery({ query: MyBadgesDocument, fetchOnMount: false });
   async function refresh(): Promise<ApiFailure | null> {
     const { data, error } = await query.execute();
     if (error || !data) return (failure.value = operationFailure(error));
     badges.value = data.myBadges.data;
     return null;
   }
   ```

4. Export it from `features/settings/index.ts`; the view imports it from `~/features/settings`.

### Add an admin console area

`pnpm gen web:admin-page badges --permission SUPPORT_READ --icon Award`, then fill
`features/admin-badges` with composables that call `adminRequest` (ENG-431) and the view with the
shared grid (`features/admin/components/data-grid.vue`).

## Lessons

- `modules/` is reserved by Nuxt: every `modules/*/index.ts` is loaded as a Nuxt module, so
  feature folders are `features/` (same as mobile `src/features/`).
- Nuxt 4 once pulled a second `vue`; vue-i18n then augmented the wrong copy and every `$t` failed
  typecheck. The fix is one `vue` version: bump it in `apps/web/package.json` and run
  `pnpm install`, never `pnpm dedupe` (ENG-534, ENG-535). One `vite` for the whole workspace too
  (`apps/specs` is on Vite 8 like Nuxt), or `nuxt.config.ts` fails on the Tailwind plugin type.
- Vite 8 (Rolldown) takes `manualChunks` only as a function, and a group that matches a dependency
  pulls the Vue runtime into it, so the entry loaded AG Grid on every page. The config has no manual
  chunks; check the entry size if you add one.
- shadcn-nuxt treated every entry under its folder as a component folder: `cn()` lives in
  `shared/utils/cn.ts`, not `shared/ui/utils.ts`. The module is not installed any more; the
  shadcn CLI only needs `components.json`.
- A barrel must not re-export a file with an import side effect or a heavy library.
- `core/navigation/routes.ts` is also compiled by the Nitro project, where the router types do
  not exist; the path helpers accept any string there.
- `nuxt build` and `nuxt typecheck` both write `.nuxt/`: never run them at the same time.
- `nuxt dev` listens on `::1` only by default; for a browser that needs IPv4, start it with
  `pnpm --filter web dev --host 127.0.0.1`.
