# Mobile architecture

How `apps/mobile` (Expo SDK 58, React Native 0.88, Expo Router, NativeWind, React Native Reusables,
urql) is laid out and what may import what. The rules with IDs live in
`apps/specs/specs/heart-flint/engineering.md` *Mobile structure* (ENG-370..393, ENG-490..498),
*Mobile UI kit and routes* (ENG-105..110, ENG-132, ENG-340..345), *Mobile i18n* (ENG-111..114,
ENG-150..154), *Client errors* (ENG-95..101, ENG-360..368) and *Mobile API client* (ENG-20..23,
ENG-230); this page is the map and the reasons.

## Layout

```
apps/mobile/
  app/                      Expo Router routes only (ENG-490)
    _layout.tsx             root Stack, providers, gates, headless bridges; imports `@/i18n` first
    index.tsx               the `/` route
    (auth)/ (onboarding)/   route groups (no URL prefix, ENG-108)
    (tabs)/<tab>/           screens that keep the tab bar (ENG-109)
    settings/ safety/ support/ legal/      root stacks with their own header (+ `_layout.tsx`)
    chat/[conversationId].tsx call/ match/ paywall.tsx store.tsx   modals in the root Stack
    +native-intent.tsx      system link → redirectLink (ENG-391)
  src/
    features/<feature>/     named like the web feature (ENG-376)
      index.ts              barrel: the only thing outside code imports (ENG-378)
      screens/              <name>-screen.tsx, one per screen (ENG-492)
      components/           <name>.tsx, every other .tsx that renders UI
      hooks/                use-<name>.ts(x), one hook each (ENG-392); data access lives here (ENG-370)
      i18n/                 en.ts vi.ts: the feature's messages (ENG-493)
      <name>-store.ts       module state on createStore (ENG-375)
      types.ts              the feature's types
      *-events.tsx          headless bridges that render no UI (also purchase-sync.tsx, push-setup.tsx,
                            app-status-gate.tsx, voice-player-host.tsx)
      <topic>.ts            pure helpers and constants (format.ts, steps.ts, contacts.ts)
    core/                   infrastructure that touches the API, session, platform or config (ENG-390)
      graphql/              urql client, readApiError, Result, usePending, refresh, ws
      session/ observability/ i18n/ (engine)   token store + useSession; Sentry + analytics; i18next
      navigation/           routes.ts (ENG-108), links.ts (ENG-391)
      store.ts upload.ts config.ts app-info.ts brand.ts ignore-logs.ts
    shared/                 what features share and that touches none of the above (ENG-107)
      ui/                   React Native Reusables primitives + Avatar
      components/           toast, confirm-dialog, bottom-sheet, keyboard-view, load-error, stack-root-back
      hooks/                use-stack-screen-options
      theme/                colors.ts (ENG-374), use-theme-colors.ts
      utils/                cn, format-date, image
    graphql/                the documents by API module (ENG-496) + codegen output
      <api-module>/         queries / mutations / subscriptions / fragments .graphql
      __generated__/        codegen output, gitignored (ENG-545); index.ts is `@/graphql`
    i18n/                   the one merge point: en.ts / vi.ts = shell + every feature (ENG-494)
      shell/ native/        `common`, `tabs`, `errors`; OS permission texts (ENG-114)
  scripts/                  check-structure.mjs, check-i18n.mjs, check-graphql.mjs, typed-routes.js
  app.json app.config.ts    native identity; app.config.ts is the one other reader of process.env
  knip.json codegen.ts tailwind.config.js global.css
```

`@/` resolves to `src/`. Read `src/features/settings` (several screens, hooks, a shared row) and
`app/settings/` (a stack with a header) before adding a screen.

## Same as web

`apps/mobile` is laid out like `apps/web/app`, so a file is where its web counterpart is:

| Web (`apps/web/app/`) | Mobile (`apps/mobile/src/`) |
|---|---|
| `graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql` | `graphql/<api-module>/{queries,mutations,subscriptions,fragments}.graphql` (ENG-131, ENG-496) |
| `core/` (graphql, session, analytics, config, navigation) | `core/` (graphql, session, observability, i18n, navigation, config) |
| `shared/{ui,components,composables,utils}` | `shared/{ui,components,hooks,theme,utils}` |
| `features/<f>/{components,composables}/` | `features/<f>/{screens,components,hooks}/` |

What stays different: routes are `app/` (Expo Router) with no `pages/` and `views/` split, a screen
is a feature file (ENG-492), the messages merge in `src/i18n` (ENG-494), and state is a
`createStore` file (ENG-375) where web uses Pinia.

## Layers

```
app/ (routes, layouts) → features/<x> (barrels) → shared, core, graphql
                         features → other features' barrels, one way (ENG-498)
```

- A route file reads its params and renders one screen from a feature barrel: at most 15 lines,
  only `useLocalSearchParams`, imports only `expo-router`, `@repo/core`, `@/core/navigation/routes` and feature
  barrels (ENG-490). Params arrive as props (ENG-491):

  ```tsx
  // app/chat/[conversationId].tsx
  import { useLocalSearchParams } from 'expo-router';
  import { ConversationScreen } from '@/features/chat';

  export default function ConversationRoute() {
    const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
    return <ConversationScreen conversationId={conversationId} />;
  }
  ```

  A route with no params is one line: `export { DataExportScreen as default } from '@/features/settings';`.
- `_layout.tsx` is wiring only: `Stack` / `Tabs`, `screenOptions`, titles, `unstable_settings`,
  providers (ENG-495).
- `src/core` and `src/shared` never import a feature (ENG-390).
- Outside a feature, only its barrel `@/features/<x>` is imported; inside, relative paths between its folders (`../hooks/use-conversation`; ENG-378).
  The single exception is `src/i18n`, which imports each feature's `i18n/` (ENG-494).
- The feature graph has no cycle. When a lower feature must tell a higher one something, it emits
  on a `createEmitter` and the higher one listens from its store (ENG-498): safety's block emits
  `onMemberBlocked`, and `matches-store` and `conversations-store` drop the row.
- Only a `use-*.ts` hook, a `*-store.ts`, `src/core` or a headless bridge calls the API; a screen or
  component never imports `urql` or a document (ENG-370).

Why: Expo Router turns every file under `app/` into a URL that deep links and pushes depend on, so
routes stay thin and frozen while the screens behind them move freely inside features. Keeping data
access in hooks lets a screen be read top to bottom as layout.

## Imports

| Name | From |
|---|---|
| Documents and generated types | `'@/graphql'` (never `__generated__` directly; ENG-230) |
| Core enums mapped by codegen, limits, `ErrorCode` | `'@repo/core'` (ENG-320, ENG-240) |
| Client, `readApiError`, `ok` / `fail`, `Result`, `usePending` | `'@/core/graphql'` (ENG-95, ENG-98) |
| Navigation targets | `routes` from `'@/core/navigation/routes'`, never an inline path (ENG-108) |
| Colours | `'@/shared/theme/colors'` or theme tokens; no hex outside it (ENG-374, ENG-132) |
| Brand strings, storage keys | `'@/core/brand'` (ENG-497) |
| `process.env` | only `src/core/config.ts` (ENG-154) |
| Toast, dialog, sheet, keyboard | `'@/shared/components/<file>'` (ENG-105, ENG-106, ENG-340, ENG-341) |
| Another feature | `'@/features/<x>'` |

## Where code goes

| Kind of code | Place | Rule |
|---|---|---|
| A route | `app/<path>.tsx`, thin | ENG-490, ENG-491, ENG-109 |
| A screen | `src/features/<owner>/screens/<name>-screen.tsx`, exported from the barrel | ENG-492 |
| A screen's title | the folder's `_layout.tsx`; data-dependent: `<Stack.Screen options>` in the screen | ENG-495 |
| A read | `hooks/use-<name>.ts` with `useQuery` and an explicit `requestPolicy` | ENG-370, ENG-371, ENG-372 |
| A mutation | a hook method returning `Promise<Result<T>>` (no `useMutation`) | ENG-98, ENG-361, ENG-371 |
| State several screens render | `<name>-store.ts` on `createStore` | ENG-345, ENG-375 |
| A failure message | `errorMessage(t, '<feature>', error)`; a failed load is `<LoadError>` | ENG-363, ENG-364 |
| UI text | `src/features/<x>/i18n/en.ts` + `vi.ts`, read with `t()` | ENG-111, ENG-493 |
| A date | `src/shared/utils/format-date.ts` | ENG-153 |
| An upload | `uploadMedia` from `src/core/upload.ts` | ENG-342 |
| A list row, field, primitive | `SettingsRow`, `ui/input`, `src/shared/ui/*` | ENG-107 |
| A GraphQL document | `src/graphql/<api-module>/<kind>.graphql` | ENG-496 |

## Generators

```sh
pnpm gen mobile:feature badges                             # barrel, i18n/en.ts + vi.ts merged in src/i18n
pnpm gen mobile:screen badges/[badgeId] --feature badges   # thin route + screens/ file + title + routes entry
pnpm gen mobile:graphql myBadges                           # document of an existing API operation
pnpm gen mobile:hook badges use-my-badges --operation MyBadges   # hooks/use-my-badges.ts running it
```

`mobile:feature` creates a folder (`screens/`, `components/`, `hooks/`) only when it writes a file
into it. `mobile:graphql` places the document by API module like `web:graphql`, with `--module` to
override the module (ENG-496). `mobile:hook` writes the hook in the urql style of ENG-371 for the
document's kind (a query, a page, a mutation in `usePending`, a subscription) with the return names of
ENG-372; without `--operation` it writes a minimal hook, and `--export` lists it in the barrel. Each takes `--dry` and `--help`, never overwrites a file and prints
follow-ups under `next:`, such as the header title to add in the folder's `_layout.tsx` (ENG-513,
ENG-515). After a document
changes: `pnpm --filter mobile codegen`.

## Gates

| Command | Checks |
|---|---|
| `pnpm --filter mobile typecheck` | typed routes (`scripts/typed-routes.js`), then `tsc --noEmit` with `noUnusedLocals` |
| `pnpm --filter mobile check:structure` | every rule marked *checked*: thin routes, params as props, barrels, file placement by role, layers, feature cycles, data access, urql style, store and file names, colours, brand literals (ENG-370..393, ENG-490..498) |
| `pnpm --filter mobile lint:unused` | knip: unused files, exports, types, dependencies (ENG-393) |
| `pnpm --filter mobile lint:i18n` | EN / VI parity, unknown keys, bare JSX text, feature message folders (ENG-113, ENG-493) |
| `pnpm check:graphql` | documents only in `src/graphql/<api-module>/<kind>.graphql`, each kind in its file, names unique (ENG-496) |
| `pnpm lint:names` | kebab-case under `src/` and `app/` (route groups and `[param]` allowed) |

`pnpm typecheck:all` runs `check:graphql`, `check:structure`, `lint:unused`, `typecheck` and
`check:i18n`, which runs the mobile `lint:i18n` with the web check.

## Worked examples

### Add a screen

1. Spec rule first (`apps/specs/specs/heart-flint/<area>.md`).
2. `pnpm gen mobile:screen settings/badges --feature settings --title "Badges"` writes
   `app/settings/badges.tsx`, `src/features/settings/screens/badges-screen.tsx` (exported from the barrel),
   `settings.badges.title` in the feature's `i18n/en.ts` / `vi.ts` (VI marked `(cần dịch)`) and
   `routes.badges` in `src/core/navigation/routes.ts`.
3. Add `<Stack.Screen name="badges" options={{ title: t('settings.badges.title') }} />` to
   `app/settings/_layout.tsx`.
4. Data: a `hooks/use-badges.ts` hook in the feature (`useQuery` with `requestPolicy`, ENG-371); the
   screen calls it and renders `loading` / `error` / data (ENG-372).
5. Navigate with `router.push(routes.badges)`.
6. `pnpm --filter mobile check:structure`, `pnpm --filter mobile lint:i18n`,
   `pnpm --filter mobile typecheck`.

### Add a query

1. The API operation exists (see `docs/api-architecture.md`), and `schema.gql` is current
   (`pnpm --filter api schema:generate`).
2. `pnpm gen mobile:graphql myBadges` appends the document to
   `src/graphql/<api-module>/<kind>.graphql`; `pnpm --filter mobile codegen`.
3. `pnpm gen mobile:hook badges use-my-badges --operation MyBadges` writes the hook that imports
   `MyBadgesDocument` from `@/graphql`; the screen calls the hook, never the document.

### Add a mutation

The hook returns a `Result`, the screen decides how to show a failure (ENG-99, ENG-361):

```ts
const save = (): Promise<Result> =>
  track(async () => {
    const result = await client.mutation(SaveBadgeDocument, { input }).toPromise();
    return result.data ? ok() : fail(readApiError(result.error));
  });
// screen: const r = await save(); if (!r.ok) toast.show(errorMessage(t, 'settings', r.error));
```

## Lessons

- A route file is a URL: moving or renaming one breaks deep links and push `url`s (ENG-108). Move
  the screen, not the route.
- A native dependency needs a dev client rebuild (`pnpm --filter mobile ios`) before the app loads
  again; say so in the commit or report (ENG-535).
- `react` is pinned for the whole workspace in `pnpm-workspace.yaml` because Expo pins it; never
  bump it in `apps/mobile/package.json` alone (ENG-535).
