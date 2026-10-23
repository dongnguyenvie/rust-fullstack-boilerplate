# Web architecture

How `apps/web` (Nuxt 4) is laid out and what may import what. The rules with IDs live in
`apps/specs/specs/heart-flint/engineering.md` *Web structure* (ENG-380..386, ENG-410..412,
ENG-458..463); this page is the map and the reasons.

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
      components/ composables/ graphql/
      <feature>-store.ts  <feature>-types.ts  <topic>.ts
    shared/                 no domain
      ui/                   shadcn-vue parts (CLI output, PascalCase files)
      components/ composables/ utils/
    core/                   infrastructure: graphql, session, analytics, events,
                            navigation (ROUTES), shell stores, runtime config
    layouts/                Nuxt layouts
    shell/                  parts only layouts use (rail, tab bar, headers, admin sidebar)
    middleware/ plugins/ assets/ graphql/ (codegen output + index.ts)
    app.vue error.vue
  server/                   Nitro routes and plugins
  i18n/ public/ nuxt.config.ts codegen.ts
```

`app/shared/` is the app's folder for code without a domain. It is not Nuxt 4's root `shared/`
(`#shared`, code for both app and server), which this app does not use.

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

`$t` / `$te` and `<i18n-t>` in templates are vue-i18n globals. Nitro keeps its own
auto-imports (`defineEventHandler`, `readBody`); `useRuntimeConfig` and `defineNitroPlugin`
come from `'#imports'`.

## Where a component goes

1. Used by one page: next to that page's `view.vue`.
2. Used by two pages and part of a domain: `features/<x>/components/`, exported from the barrel.
3. No domain: `shared/components/`. A primitive: `shared/ui/`. Only layouts: `shell/`.

## Routes

`ROUTES` (`core/navigation/routes.ts`) builds every path through `page('/admin/users')` or
`pageWith('/admin/users/:id()')`, typed by the paths the typed router (`experimental.typedPages`)
generates from `app/pages`. A typo or a removed page fails `check-types`. `localePath` takes
`{ path: ROUTES.public.<x> }`.

## GraphQL

Documents live in the `graphql/` folder of the feature that owns the API module
(`features/chat/graphql/*.graphql`); the app-wide `app-config` and `users` groups live in
`core/graphql/documents/`. Codegen still writes one output, `app/graphql/__generated__/`, and
everything imports `~/graphql` (ENG-131).

## Generators

```sh
pnpm gen:page admin/users/[id] --layout admin --feature admin-users --title "User"
pnpm gen:feature promo-banner
```

`gen:page` writes the page and its view, adds `i18n.pages` (`false`) for member, admin, sign-in
and onboarding routes, the title key in `en.json` / `vi.json` (the VI copy is marked for
translation) and a `ROUTES` entry. `gen:feature` writes the barrel, `<name>-types.ts` and the
`components/`, `composables/`, `graphql/` folders. Both refuse to overwrite and take `--dry-run`.

## Gates

`pnpm typecheck:all` runs `pnpm check:web-structure` (R1, R2, R4, R5, R6) next to the
GraphQL, deps, errors and i18n checks; `pnpm lint:names` covers `apps/web/app` and
`apps/web/server`; `pnpm --filter web lint` lints `.ts` and `.vue`.

## Lessons from the move

- `modules/` is reserved by Nuxt: every `modules/*/index.ts` is loaded as a Nuxt module, so
  feature folders are `features/` (same as mobile `src/features/`).
- Nuxt 4 pulled a second `vue`; vue-i18n then augmented the wrong copy and every `$t` failed.
  `pnpm dedupe` at the root fixes it. One `vite` for the whole workspace too (specs is on
  Vite 8 like Nuxt), or `nuxt.config.ts` fails on the Tailwind plugin type.
- Vite 8 (Rolldown) takes `manualChunks` only as a function.
- shadcn-nuxt treats every entry under its folder as a component folder: `cn()` lives in
  `shared/utils/cn.ts`, not `shared/ui/utils.ts`. The module is not installed any more; the
  shadcn CLI only needs `components.json`.
- A barrel must not re-export a file with an import side effect or a heavy library.
- `core/navigation/routes.ts` is also compiled by the Nitro project, where the router types do
  not exist; the path helpers accept any string there.
