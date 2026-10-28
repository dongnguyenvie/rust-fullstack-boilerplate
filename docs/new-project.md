# Start a new project from this repo

How to start a new product from this monorepo: clone it, rename it, strip the Heart Flint business,
keep the foundation, and then plan and build the new business with the in-repo task system. Written
for the owner and for agents working the clone plan. Rules are cited by ID (`engineering.md`);
commands are the ones in `package.json` files and `scripts/` (ENG-536).

Examples use `acme` (kebab-case name), `Acme` (display name) and `ACM` (task prefix). Replace all
three with the new project's names.

## 1. Outcome

- A new repo (`acme-platform`, default branch `master`, remote `origin`) with the same stack, layout,
  rules and gates: NestJS API, Nuxt web app and admin console, Expo app, spec hub, `@repo/core`,
  `@repo/email`, generators, gates and `pnpm task`.
- Working foundation: member sign-in (email OTP, Google, Apple, Facebook, phone SMS), device
  sessions, consent, account deletion and purge, data export, file uploads to S3, push tokens and
  delivery, transactional and marketing email, BullMQ jobs, Redis, i18n EN/VI, Sentry and PostHog,
  maintenance mode and force update, legal pages, support requests, admin console (password + TOTP,
  RBAC, audit log, admin accounts, settings, legal, support, users).
- No Heart Flint business code, models, enums, strings, spec rules or branding (`pnpm check:strip`
  passes, ENG-561); one fresh baseline migration; every gate green (§3.11).
- A first plan for the new business in `apps/specs/specs/tasks/` (§5).

Do the strip once. When it is done, keep the result as a template (a tagged commit or its own repo)
so the next project only renames. The branch `github/template/foundation` of this repo is not such a
template: it is an ancestor of `master` (docs, generators, ENG-530..537) and still holds every
business module.

## 2. Keep, remove, adapt

**Keep**: generic foundation, rename only. **Adapt**: keep the module, cut the dating parts.
**Borderline**: decide per product; the default is in bold. **Remove**: Heart Flint business. Every
row was checked against the code, not the name.

### API modules (`apps/api/src/modules`)

| Module | Decision | What it holds, what to cut |
|---|---|---|
| `@core`, `@shared` | Keep | Config, Prisma, Redis, S3, email, guards, errors, GraphQL + pub/sub, rate limits, crypto, audit, observability, pagination, scalars. Cut `@core/entitlements` (port typed with `SubscriptionTier`) unless subscriptions stay, and the removed enums in `@shared/enums/register-graphql-enums.ts` |
| `@jobs` | Adapt | Keep lanes `mail`, `users`, `support`, `notifications`, `marketing`, `metrics`, `housekeeping` (prune their handlers); remove `matches`, `discovery`, `chats` (and `moderation` if dropped) from `contracts/queues.ts`, `schedules.ts`, `payloads.ts`, `producers/`, `processors/` |
| `files` | Keep | Presign, confirm, attach, release, orphan cleanup. Trim `FileFeatureType` in `@repo/core` to the features left (`SUPPORT_SCREENSHOT` stays) |
| `app-config` | Keep | Min app version, maintenance mode, legal documents |
| `auth` | Keep | Email OTP, Google / Apple / Facebook, phone OTP (Twilio, stub, or the `email` demo sandbox, ACC-155), device sessions, consent. Ports `BAN_LIST_CHECKER`, `SANCTION_APPEALS` (see pitfalls) |
| `support` | Keep | Support requests, screenshots through `files`, admin queue, mails. Re-word `SupportCategory` |
| `users` | Adapt | Keep account, identities, email / phone change, delete + purge, data export, locale, last-active, `user-data.registry.ts`. Cut birthday, gender, `interestedIn`, `lat` / `lng`, underage block, `passport/`, the dating onboarding steps and the `PhotosModule` import |
| `admin` | Adapt | Keep sign-in (password + TOTP), RBAC, admin accounts, audit log. `services/admin-users.service.ts` reads `report`, `profile`, `photo`, `entitlement`, `swipe`, `match`, `message` straight from Prisma; `AdminMetric` counts swipes, matches, messages, revenue |
| `notifications` | Adapt | Keep push tokens, `services/push-delivery.service.ts`, `marketing/` (consent, campaigns, unsubscribe, SES/SNS events). Cut the dating `NotificationType`s, `notifications.strings.ts` and the listeners (it imports `chats`, `matches`, `moderation`, `profiles`, `swipes`) |
| `photos` | Borderline, **remove** | Profile photos 2–9, HEIC to JPEG, metadata strip, blur copies, profile video. Keep only for a user photo gallery; plain uploads use `files` |
| `moderation` | Borderline, **remove** | Ban list (binds auth's ports), warn / suspend / ban / restore, appeals, Rekognition photo and video screening, selfie verification. Keep a slim version (ban list, member actions, appeals) for a product with user content |
| `safety` | Borderline, **remove** | Block, report with snapshots, contact blocking, user flags. A social product re-specs it |
| `subscriptions` | Borderline, **remove** | App Store / Google Play verification, store notifications, entitlements (reusable) plus tiers, promo codes, invites, consumables (dating). Keep the store plumbing only if the app sells through the stores, then re-spec the tiers |
| `chats` | Borderline, **remove** | Conversations per match, messages, photos, voice, typing, read receipts, LiveKit calls, spam classifier |
| `profiles`, `discovery`, `swipes`, `matches` | Remove | The dating core |

### Database (`apps/api/prisma`)

| Path | Decision |
|---|---|
| `schema/base.prisma`, `auth`, `admin`, `app-config`, `files`, `support` `.prisma` | Keep |
| `schema/users.prisma` | Adapt: `User` without the dating columns, `DataExport`; drop `UnderageBlock`, `Passport`, `PassportRecent` |
| `schema/notifications.prisma` | Adapt: keep `PushToken`, `MarketingConsent*`, `EmailSuppression`, `Campaign*`; re-type `NotificationPreference` |
| `schema/photos`, `moderation`, `safety`, `subscriptions`, `chats` `.prisma` | With their module |
| `schema/profiles`, `discovery`, `swipes`, `matches` `.prisma` | Remove |
| `migrations/20261020122406_baseline` | Replace with a new baseline (§3.7) |
| `seed.ts`, `seed/admin.ts` | Keep (legal v1, app config, first admin, ENG-403) |
| `seed/demo-members.ts`, script `seed:demo`, `SEED_DEMO*` env | Remove (ENG-404) |

### Packages

| Path | Decision |
|---|---|
| `packages/core/src/lib` | Keep `dayjs.ts`, `time.ts`; `text-rules.ts` (contact-info checker, PRO-70..74) only with user-written text |
| `packages/core/src/enums` | Keep `auth`, `admin` (trim `AdminMetric`), `permission` + `role-name`, `support`, `marketing`, `notification` (re-type), `file-media` (trim); `member` keeps `Locale`, `DataExportStatus`, drop `Gender`, `OnboardingStep`. Remove `chat`, `photo`, `profile`, `swipe`, `safety`, `moderation`, `subscription` with their modules |
| `packages/core/src/constants` | Keep `auth`, `rbac` (trim to the permissions left), `support`, `marketing`, `member` (drop the age limits), `file-media`; adapt `error-code` (keep generic and account codes) and `analytics-event` (the funnel is dating); remove `chat`, `discovery`, `icebreaker`, `match`, `profile`, `safety`, `subscription` |
| `packages/email/src/templates` | Keep `otp-code`, `admin-invite`, `email-changed-notice`, `data-export-ready`, `support-request-*`, `marketing-campaign`; `appeal-decided` goes with moderation; rebrand `theme.ts` |
| `packages/repo-skills` | Keep: `pnpm task`, skills `task-plan`, `task-run`, `task-coordinate`; edit `tasks.config.json` (§3.2) |
| `packages/eslint-config`, `jest-config`, `typescript-config` | Keep |

### Web (`apps/web/app`)

| Path | Decision |
|---|---|
| `core/`, `shared/`, `layouts/`, `middleware/`, `plugins/`, `../server/` | Keep |
| `shell/` | Adapt: nav items and the logo link point at `ROUTES.app.discover` |
| Features `auth`, `legal`, `support`, `marketing`, `settings` (adapt), `onboarding` (adapt) | Keep |
| Features `admin`, `admin-accounts`, `admin-audit`, `admin-config`, `admin-legal`, `admin-support`, `admin-campaigns` | Keep |
| Features `admin-users`, `admin-metrics`; page `admin/index` (dashboard reads `admin-queues`) | Adapt |
| `admin-queues` (reports, photos, flags, verifications, appeals), `admin-ban-list`, page `appeal` | With moderation and safety |
| `subscriptions`, `admin-promo-codes`, pages `invite/[code]`, `app/invite`, `app/settings/subscription` | With subscriptions |
| `photos`, `chat`, `calls` | With their API module |
| `discover`, `matches`, `profile`, `profile-card`, `safety`; pages `app/{discover,explore,likes,top-picks,matches,chats,profile,safety}` | Remove |
| Public pages `index`, `terms`, `privacy`, `support`, `maintenance`, `unsubscribe`, `design-system`, `sign-in/*` | Keep; `community-guidelines` only with user content |
| `graphql/<api-module>/` | Follows the API modules; regenerate (§3.8) |

### Mobile (`apps/mobile`)

| Path | Decision |
|---|---|
| `src/core`, `src/shared`, `src/i18n` | Keep; `src/core/brand.ts` is the identity (§3.3) |
| Features `app-status`, `auth`, `legal`, `support`, `settings` (adapt), `notifications` (adapt), `onboarding` (adapt) | Keep |
| Routes `_layout`, `index`, `(auth)/{welcome,email,code,phone,consent,restore}`, `legal/`, `support/`, `settings/{index,email,phone,sign-in-methods,delete-account,data-export,notifications}` | Keep |
| `(tabs)/` | Replace the four tabs with the new app's tabs (start with one home tab) |
| `(onboarding)/` | Keep `name`, `onboarding`; drop `birthday`, `gender`, `interested-in`, `location`, `photos`, `underage` |
| `photos`, `verification`, `subscriptions` features; `(auth)/banned`, `paywall`, `store`, `settings/{subscription,invite}` | With their API module |
| `discover`, `matches`, `chat`, `calls`, `profile`, `profile-card`, `safety`; routes `match/`, `chat/`, `call/`, `safety/` | Remove |
| Native plugins in `app.json` / `app.config.ts` | Drop with their feature: `expo-contacts` (safety), `expo-iap` (subscriptions), `expo-location` (discovery), `expo-camera` (verification), `expo-audio`, `expo-video`, LiveKit and WebRTC (chat, calls) |

### Tooling, spec, repo

| Path | Decision |
|---|---|
| `scripts/gen`, `scripts/check-*.mjs`, `scripts/lint-spec.mjs`, `scripts/setup.mjs`, `scripts/worker-sync.sh`, `scripts/e2e-web` | Keep; fix the samples and SQL named in the pitfalls |
| `scripts/strip-terms.mjs` (term list of `pnpm check:strip`) | Adapt to the decisions before the strip (§3.5); when the strip is done, rewrite it for the new product, for the next fork |
| `apps/specs` (spec hub, `/tasks` board) | Keep |
| Spec `engineering.md`, `app-settings.md`, `web-shell.md` | Keep, adapt examples and routes |
| Spec `accounts.md`, `admin.md`, `notifications.md`, `web.md` | Adapt (onboarding links, screens, metrics, `NTF` types, web parity and dating screens; `MKT`, public pages, sessions and tokens stay) |
| Spec `_index.md` | Rewrite product, glossary, principles, constants, module map; keep *Spec conventions* |
| Spec `profile`, `discovery`, `matching`, `chat`, `safety` `.md`; `moderation`, `subscriptions` by decision | Remove with the module. The file of a kept module stays, a borderline one kept by decision included: its cut rules become withdrawn stubs (ENG-562) |
| `apps/specs/specs/tasks/hf-*` | Remove (old plans) |
| `mockups/heart-flint-redesign.html`, `docs/design-guidelines.md` palette | Replace with the new design |
| `.github/workflows/api-image.yml`, `docker-compose.*`, `.env*.example` | Keep, rename |

## 3. Procedure

Run the steps in order; each ends with its gate. Steps 3.1–3.5 are done by hand on `master`, before
the plan; steps 3.6–3.11 are the phases of the clone plan (§4), on its plan branch. The product line
of `CLAUDE.md` and `SUMMARY.md` changes in 3.3, on `master`, before any agent works the plan
(ENG-564).

### 3.1 Clone

Fresh history (default: no Heart Flint history in the new product):

```sh
git clone --depth 1 https://github.com/dongnguyenvie/heart-flint-platform.git acme-platform
cd acme-platform && git rev-parse --short HEAD     # note the source commit
rm -rf .git && git init -b master && git add -A && git commit -m "chore: start from heart-flint-platform <sha>"
gh repo create <owner>/acme-platform --private --source . --remote origin --push
```

Keep history instead when you want to cherry-pick later foundation fixes from this repo:
`git clone` without `--depth`, `git remote rename origin upstream`, then the same `gh repo create`.
Both worker modes assume `origin` and `master` (ENG-560): solo workers sync to `master` with
`scripts/worker-sync.sh` (ENG-537); the strip itself runs in the coordinated mode, on a plan branch
(§4).

### 3.2 Task system

1. `packages/repo-skills/tasks.config.json`: `prefix` → `ACM`; review `areas` (keep `test`),
   `agentGuide`, `commitFormat`, `fastChecks`, `defaultBranch` and `worktreeSetup` for the new repo;
   keep `tasksDir`, `models`, `syncCommand`. Worktrees go to the gitignored `.worktrees/` unless
   `worktreeDir` says otherwise.
2. `rm -rf apps/specs/specs/tasks/hf-*`; replace the `hf-` / `HF-` examples in
   `apps/specs/specs/tasks/_index.md`, `CLAUDE.md`, `docs/workflow.md`, ENG-533 and ENG-538.
3. `pnpm install && pnpm skills:link`.

Gate: `pnpm task check`, `pnpm task list` (empty board).

### 3.3 Rename

| What | Where |
|---|---|
| Root package | `package.json` `name`, `description`, `author` |
| Spec folder | `git mv apps/specs/specs/heart-flint apps/specs/specs/acme`, then the path everywhere (below) |
| Agent and product docs | `CLAUDE.md`, `AGENTS.md`, `apps/*/CLAUDE.md`, `SUMMARY.md`, `README.md`, `docs/*.md`, `apps/specs/specs/_index.md` |
| Containers and DB | `docker-compose.dev.yml` (`container_name` ×5, `POSTGRES_DB`, bucket), `docker-compose.full-dev-deploy.yaml` (image, DB, network) |
| Env examples | `apps/api/.env.example` (`DATABASE_URL`, `S3_BUCKET`, `MAIL_FROM`, `MARKETING_MAIL_FROM`, `SUPPORT_INBOX_EMAIL`), `apps/web/.env.example` (`SENTRY_PROJECT`), `apps/mobile/.env*.example`, `.env.deploy.example` |
| API identity | `apps/api/src/main.ts` (Swagger, GraphiQL titles), `app.controller.ts` (`service`), `@core/config/configuration.ts` (dev secret prefix, `MAIL_FROM` default) and its specs |
| Mobile identity | `app.json` (`name`, `slug`, `owner`, `scheme`, bundle id, package, colours, `extra.eas.projectId` → new EAS project), `eas.json` (API URLs), `src/core/brand.ts` (scheme, app id, storage prefix `hf.`), `src/shared/theme/colors.ts`; icons with `pnpm --filter mobile brand:assets` |
| Web identity | `i18n/locales/{en,vi}.json` `brand.name`, `app/assets/css/main.css` tokens |
| Email | `packages/email/src/theme.ts`, footer and copy in `templates/` |
| CI | `.github/workflows/api-image.yml` image name |
| Accounts | New Sentry and PostHog projects, Google / Apple / Facebook client ids, Twilio, S3 bucket, SMTP / SES, store accounts: values in the `.env` files, never in code (ENG-73..78) |
| Demo deployment | A demo (`NODE_ENV=production`, `APP_ENV=staging`, SMTP = a shared Mailpit) turns on `SMS_PROVIDER=email` so phone sign-in works without Twilio (ACC-155), and sets `NUXT_PUBLIC_DEMO_INBOX_URL` / `EXPO_PUBLIC_DEMO_INBOX_URL` for the code hint (ACC-160) |

```sh
git grep -l 'specs/heart-flint' | xargs perl -pi -e 's#specs/heart-flint#specs/acme#g'
pnpm check:strip --group names        # rename what is left by hand (ENG-561)
```

The perl line also moves `SPEC_DIR` in `scripts/lint-spec.mjs` and the spec links
(`/specs/heart-flint/...`). Containers keep fixed names and host ports: if Heart Flint's dev stack
runs on the same machine, rename them and change the ports.

The product, not only the name, changes here, on `master` (ENG-564): the first line of `CLAUDE.md`
("Tinder-style dating app") and the product paragraph of `SUMMARY.md` say what Acme is in a line
or two, plus "being stripped to the foundation: ACM-1". Agents read `master`'s `CLAUDE.md` every
session; until the plan's pull request merges it would otherwise tell them they work on a dating
app. The full `SUMMARY.md` waits for §5.

Gate: `pnpm lint:names`, `pnpm lint:spec`, `pnpm check:docs`, `pnpm format:check`.

### 3.4 Setup, then prove the clone works

```sh
pnpm run setup        # env files, dev containers, install, Prisma client, migrations, seed
pnpm typecheck:all
```

Commit (`chore: rename to Acme`) and push. Every later failure is then the strip's, not the clone's.

### 3.5 Plan the strip

Write the borderline decisions (§2) into the plan, then create the phases: §4. Edit
`scripts/strip-terms.mjs` to the same decisions (drop the terms and rule prefixes of every module
you keep) and run `pnpm check:strip` once: the hit count per group is the strip's baseline
(ENG-561). Commit the plan and the term list alone and push them before any code (ENG-539).

### 3.6 API: remove the business modules

Work from the highest `MODULE_LAYER` down, so each module you delete has no importer left:

1. Delete `src/modules/<m>` for every removed module (their `*.spec.ts` go with them).
2. `src/feature-modules.ts`: drop them from `FEATURE_MODULES` (the API and the worker boot this list).
3. Their `MODULE_LAYER` goes with the folder (ENG-471); keep `users` and `admin` (generators need both).
4. `@jobs`: drop their lanes, producers, processors, payloads and schedules (ENG-482..488).
5. `prisma/schema/<m>.prisma`: delete; `users/user-data.registry.ts`: drop their models (ENG-129).
6. Adapt `users`, `admin`, `notifications`, `auth` as in §2; bind the auth ports (pitfall 1).
7. `@repo/core`: drop the enums, constants and error codes, and their `ENUM_DESCRIPTIONS` entries in
   `@shared/enums/register-graphql-enums.ts`; registration and the codegen mapping follow (ENG-546, ENG-547).
8. `apps/api/test/builders` and the remaining specs: they are typechecked (pitfall 4). In
   `apps/api/test/e2e`, delete the suites of removed modules and `support/onboarding.ts` (the dating
   flow); `support/app.ts`, `client.ts`, `accounts.ts` and the `auth` / `admin` suites stay (ENG-565).
9. Citations, right away (ENG-562): `pnpm check:strip --group prefixes apps/api packages` prints
   every code comment still citing a removed rule prefix, and `pnpm lint:spec` lists the undefined
   IDs cited in code once the spec phase is merged (pitfall 11). Fix them in this phase: later,
   nobody owns `apps/api` and they pile up.
10. Kept-module unit specs, last (ENG-563): `pnpm --filter api test` once. Typecheck compiled them
    (step 8), but a provider the strip removed from a `createTestingModule` or an enum value it cut
    fails only at run time. Fix a spec that fails on stripped wiring or values here; a failure in
    kept behaviour goes to the test phase as a note.

Gate: `pnpm --filter @repo/core build`, `pnpm --filter api prisma:generate`,
`pnpm --filter api typecheck`, `pnpm --filter api check:structure`, `pnpm check:dto`,
`pnpm --filter api check:user-data`, `pnpm check:strip apps/api` (every hit removed or moved to
`ALLOW` with a reason), and step 10.

The client gates go red in this phase and stay red until the web and mobile phases are merged
(ENG-564): the API no longer serves the types their GraphQL documents and `@repo/core` imports
name, so `pnpm check:graphql`, both codegens, `pnpm --filter web check-types`,
`pnpm --filter mobile typecheck` and `pnpm typecheck:all` fail on the plan branch. That is
expected; the plan branch reaches `master` only through its pull request (§4).

### 3.7 Database: one new baseline

There is no deployed database yet, so the old baseline is replaced, not migrated (ENG-400 keeps one
`baseline` made from the final schema). Do it **once**, in the API phase, while the baseline is the
only migration (ENG-563). From then on every schema change, a later strip phase, a fix phase or a
follow-up ticket included, is a new migration (`pnpm --filter api db:migrate -- --name <what>`),
never a second regeneration: other branches and every developer database already hold the new
baseline, and regenerating it would also drop the migrations made after it.

```sh
rm -rf apps/api/prisma/migrations/20261020122406_baseline     # keep migration_lock.toml
docker compose -f docker-compose.dev.yml down -v && docker compose -f docker-compose.dev.yml up -d
pnpm --filter api db:migrate -- --name baseline --create-only
# append the hand-written CHECKs for the tables you kept (ENG-401), e.g. photos_position_check
pnpm --filter api db:migrate && pnpm --filter api seed
```

`down -v` empties the local volumes (dev data only); without it `migrate dev` finds the old tables,
reports drift and asks to reset.

Update ENG-401's list. Never `prisma db push`. Gate: the `prisma migrate diff` check of ENG-400
reports no difference.

### 3.8 GraphQL documents and codegen

Delete `apps/web/app/graphql/<m>/` and `apps/mobile/src/graphql/<m>/` for removed modules and the
documents of removed operations in kept folders, then:

```sh
pnpm --filter web codegen
pnpm --filter mobile codegen
```

Gate: `pnpm check:graphql` (every document used, only codegen documents sent, ENG-66, ENG-430).

### 3.9 Web and mobile

- Create the landing first: web `pnpm gen:page app/home --layout app --title "Home"`; mobile
  `pnpm gen mobile:feature home`, `pnpm gen mobile:screen "(tabs)/home" --feature home`, then the
  tab in `app/(tabs)/_layout.tsx`. Repoint every `discover` default (pitfall 9).
- Delete the removed features, pages and views (web) and features and routes (mobile); trim the
  shell nav, `ROUTES` / `routes`, `ADMIN_NAV`, `nuxt.config.ts` `i18n.pages`.
- i18n: web namespaces in `i18n/locales/{en,vi}.json` (`discover`, `profileCard`, `profile`,
  `matches`, `subscriptions`, `chat`, `calls`, `safety`, `photos`); mobile `src/features/<x>/i18n`
  goes with the feature (ENG-84..88, ENG-111..113).
- Mobile: drop the native plugins and their `PERMISSION_OPTIONS` in `app.config.ts`, remove the
  dependencies by name; a native change means a dev client rebuild (`pnpm --filter mobile ios`,
  ENG-535).

Gate, per app (ENG-564):

- Web: `pnpm --filter web check-types`, `pnpm check:web-structure`, `pnpm check:deps`,
  `pnpm check:errors`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm check:strip apps/web`.
- Mobile: `pnpm --filter mobile typecheck`, `pnpm --filter mobile check:structure`,
  `pnpm --filter mobile lint:unused`, `pnpm check:i18n`, `pnpm lint:names`,
  `pnpm check:strip apps/mobile`. The structure check and `lint:unused` (knip) are the ones that
  find the files, exports and dependencies a deleted feature left behind; a typecheck does not.

### 3.10 Email, seeds, smoke, generators

- Remove email templates of removed modules and their exports; rebrand.
- Remove the demo seed (ENG-404) and its env block (ENG-405).
- `scripts/e2e-web/smoke.mjs`: the SQL that skips onboarding sets dating columns (pitfall 8).
- `scripts/gen/check.mjs` and the `example:` strings in `scripts/gen/index.mjs` (pitfall 7).

Gate: `pnpm --filter @repo/email check-types`, `pnpm gen:check`,
`pnpm check:strip packages/email scripts apps/api/prisma`.

### 3.11 Spec and docs

- Spec (ENG-562): delete only the files of removed modules; the file of every kept module stays,
  a borderline module kept by decision included (`subscriptions.md` when the store plumbing stays,
  `moderation.md` for a slim moderation). Rewrite `_index.md` (product placeholder until §5; the spec
  map is built from the `prefixes` front-matter of the files that stay, so deleting a file drops its
  prefix, ENG-92, ENG-541); rewrite ENG-471 to match the kept modules' `MODULE_LAYER`. In a kept file, prune by withdrawing: a cut
  rule keeps its row as `| SUB-19 | (withdrawn) |` (`_index.md` *Spec conventions*), so code that
  still cites it resolves and no later rule reuses the ID (`pnpm lint:spec` fails on a stub
  rewritten with new text, ENG-540); kept rules keep their IDs (code cites
  them). New rules take the next free number above the stubs.
- Docs: worked examples in `docs/api-architecture.md` (`matches`), `web-architecture.md`,
  `mobile-architecture.md`, the API modules paragraph of `codebase-summary.md`, the app rows of the
  root `CLAUDE.md`, `MatchModel` in `apps/api/CLAUDE.md`, package READMEs, `SUMMARY.md` (the new
  product or a foundation feature list). Keep this guide until the strip is done (the phases cite
  it), then delete it or rewrite it for the new product.

Gate: `pnpm lint:spec`, `pnpm check:docs`, `pnpm check:strip apps/specs docs`, then the full set:
`pnpm format && pnpm format:check`, `pnpm typecheck:all`, `pnpm lint:names`, `pnpm check:i18n`,
`pnpm task check`, `pnpm check:strip`.

### Pitfalls found in the code

| # | Pitfall | Fix |
|---|---|---|
| 1 | Typecheck does not see Nest DI. `moderation` binds auth's `BAN_LIST_CHECKER` and `SANCTION_APPEALS` (used by `member-auth.service.ts` and `users/services/identities.service.ts`); without it the API fails at boot | Bind `NoopBanListChecker` (`auth/services/ban-list.checker.ts`) and a no-op appeals provider in `auth`, or keep a slim moderation; boot API and worker in the test phase |
| 2 | `ENTITLEMENT_SERVICE` is consumed by `profiles`, `discovery`, `swipes`, `matches`, `users/passport` | Remove the port with them, or keep `subscriptions` |
| 3 | `admin-users.service.ts` and the metrics aggregation read business tables through Prisma, so `check:structure` cannot flag them | They fail typecheck after `prisma:generate`; adapt user detail and `AdminMetric` |
| 4 | `apps/api/tsconfig.json` excludes only `node_modules` and `dist`: every `*.spec.ts` and `test/builders` is typechecked | Delete specs with their code; fix the rest in the same phase |
| 5 | The baseline ends with hand-written CHECKs on `matches`, `swipes`, `users` lat / lng and `photos` (ENG-401) | Re-add only those for kept tables to the new baseline |
| 6 | `pnpm gen api:module` registers in `feature-modules.ts`, writes a `MODULE_LAYER` below `admin` and a row in `users/user-data.registry.ts` | Keep the `admin` and `users` modules at those paths |
| 7 | `scripts/gen/check.mjs` uses the `matches` lane and the `MatchCreated` subscription; only `matches` and `chats` declare `@Subscription`, so none is left | Point the job sample at a kept lane (`users`); drop or replace the subscription samples |
| 8 | `scripts/e2e-web/smoke.mjs` sets the member ACTIVE plus the deck basics and a location in SQL | Write the new `User` columns |
| 9 | Sign-in lands on `discover`: web `features/auth/auth-redirect.ts`, `pages/app/index.vue`, `shell/app-rail.vue`, `shell/app-tab-bar.vue`, `shell/public-header.vue`; mobile `src/core/navigation/links.ts`, `features/auth/screens/start-screen.tsx`, the onboarding location step | Generate the home page / tab first, then repoint |
| 10 | Sign-up creates the member as `ONBOARDING` (`member-auth.service.ts`); the clients route on it (web `features/auth/auth-redirect.ts`, mobile `features/auth/hooks/use-auth-route.ts`), marketing audiences filter on it, account restore falls back to it | Keep a minimal onboarding (name) that sets `ACTIVE`, or create members `ACTIVE` and drop the routing |
| 11 | `pnpm lint:spec` knows only the prefixes the spec files declare (ENG-92, ENG-541): once a removed module's file is gone, code citing its prefix is no longer an "undefined ID" | `pnpm check:strip --group prefixes` finds those citations; the advisory "undefined IDs" list shows citations of deleted rows of kept prefixes |
| 12 | ENG rules use business modules as examples: ENG-471 (layer order, must match the `MODULE_LAYER` numbers), ENG-401, ENG-91, ENG-109, ENG-122, ENG-123, ENG-517 | Rewrite ENG-471 and ENG-401 now; the rest when touched |

## 4. The clone as a task plan

After §3.5, in the new repo (prefix `ACM`, empty board, so the plan is `ACM-1`):

```sh
pnpm task new "Strip Heart Flint to the foundation" --slug foundation-strip --priority P0
# edit plan.md: the borderline decisions of §2 and a link to docs/new-project.md
pnpm task phase ACM-1 "Spec: foundation spec, business specs out" --area spec --model opus --brainstorm no
pnpm task phase ACM-1 "API: strip to the foundation, new baseline" --area api --model opus --brainstorm no
pnpm task phase ACM-1 "Web: business out, home page, admin trimmed" --area web --model sonnet --brainstorm no --blocked-by ACM-1.2
pnpm task phase ACM-1 "Mobile: business out, home tab, native plugins trimmed" --area mobile --model sonnet --brainstorm no --blocked-by ACM-1.2
pnpm task phase ACM-1 "Email, seeds, e2e smoke, gen:check samples" --area infra --model sonnet --brainstorm no --blocked-by ACM-1.2
pnpm task phase ACM-1 "Docs and agent guides" --area docs --model sonnet --brainstorm no --blocked-by ACM-1.1,ACM-1.3,ACM-1.4,ACM-1.5
pnpm task phase ACM-1 "Tests: foundation boots and passes" --area test --model sonnet --brainstorm no --blocked-by ACM-1.1,ACM-1.2,ACM-1.3,ACM-1.4,ACM-1.5,ACM-1.6
pnpm task check && git add apps/specs/specs/tasks && git commit -m "tasks: ACM-1 strip Heart Flint to the foundation" && git push
```

Write each phase's *Gates* from this table (the template only names the generic fast checks):

| Phase | Steps (this guide) | Gates |
|---|---|---|
| ACM-1.1 spec | §3.11 spec part | `pnpm lint:spec`, `pnpm check:strip apps/specs` |
| ACM-1.2 api | §3.6 (steps 1–10), §3.7 | §3.6 gate (with `pnpm --filter api test` once, ENG-563), §3.7 gate |
| ACM-1.3 web | §3.8, §3.9 for web | §3.8 gate (web documents), §3.9 web gate |
| ACM-1.4 mobile | §3.8, §3.9 for mobile | §3.8 gate (mobile documents), §3.9 mobile gate: `pnpm --filter mobile check:structure` and `pnpm --filter mobile lint:unused` included |
| ACM-1.5 infra | §3.10 | §3.10 gate |
| ACM-1.6 docs | §3.11 docs part | `pnpm check:docs`, `pnpm check:strip docs` |
| ACM-1.7 test | `pnpm verify`, `pnpm --filter api test:e2e`, `pnpm gen:check`, `pnpm e2e:web`; boot `pnpm --filter api dev` and `pnpm --filter api dev:worker` | each bug: `pnpm task fix ACM-1.7 "<wrong behaviour>" --area <area>` |

The strip goes by layer, not by vertical (ENG-564). The API is one phase on purpose. Removing a
module breaks the kept modules that read it (`notifications` imports `chats` and `matches`, `admin`
reads their tables, `users` imports `photos`), so no slice of the strip passes the API gate alone;
and the phase owns the shared wiring (`feature-modules.ts`, `@jobs`, `@repo/core`, the
registry) that parallel workers must not race on (ENG-537). A strip per vertical (one module across
api, web and mobile per phase) would put every phase on that wiring, one after another. The price
is the window of §3.6: from the API phase until web and mobile are merged, the client gates are
red on the plan branch, and the coordinator's after-wave gates leave them out until then. Spec runs
beside the API; web, mobile and infra run in parallel once the schema is final.

Run the plan with the `task-coordinate` skill ("run ACM-1"), in the coordinated mode of ENG-560:

- The plan branch: `git switch -c plan/acm-1` from `master`, after the plan commit is pushed.
- Per phase: `pnpm task worktree ACM-1.2 --setup --start` (branch `task/acm-1-2` from the plan
  branch), the brief from `pnpm task prompt ACM-1.2`. The worker commits on its branch and never
  pushes, never runs `scripts/worker-sync.sh`. To take newer work from the plan it runs
  `git merge plan/acm-1` (`git merge origin/plan/acm-1` when the plan branch is pushed), never
  `git rebase`: a rebase replays the plan's merges into the phase branch as flat commits.
- The coordinator merges each phase branch into `plan/acm-1` with `--no-ff`, runs the after-wave
  gates and `pnpm check:strip` on the wave's paths, and finishes with one pull request to
  `master`. Nothing reaches `master` before it.

## 5. Then the new business

1. **Product**: write `SUMMARY.md` (what, MVP features, decisions) and the spec in
   `apps/specs/specs/acme/`: product, glossary, principles, one file per area that declares its rule
   prefix and what it covers in its front-matter (`prefixes`, `covers`), which is its spec-map row,
   so parallel spec phases never edit a shared table (ENG-531, ENG-92, ENG-541).
2. **Plan**: the `task-plan` skill per feature or area ("plan <feature>"): a plan, worker-sized
   phases with `area`, `model`, `brainstorm`, one test phase last (ENG-538, ENG-539, ENG-441).
3. **Build**: every module, operation, job, event, port, page, feature, screen, document and core
   enum starts from `pnpm gen <target>` (ENG-510); `pnpm gen --help` lists them.
4. **Run**: the `task-run` skill for one phase, `task-coordinate` for a whole plan; one integration
   branch and one PR per plan.
5. **Reuse**: a removed Heart Flint module is a reference, not a dependency. With history kept,
   read it with `git show upstream/master:<path>`; port it only after its rules are in the new spec.

## 6. Checklist

```sh
pnpm check:strip            # every group, the whole repo (ENG-561)
pnpm check:strip --all      # every hit, not the first 40 per group
```

The term list is `scripts/strip-terms.mjs`, edited to the decisions in §3.5. Its groups are the old
greps of this checklist plus the leftovers earlier forks found only after the strip (demo members,
super-like quota and button tokens, match previews, promo / invite / referral codes, contact
blocks, the old baseline path, dating theme comments):

| Group | Finds | Fails |
|---|---|---|
| `names` | `Heart Flint` / `heart-flint` / `heartflint`, `HF-` task ids, the `hf.` storage prefix, in contents and paths | yes |
| `prefixes` | rule prefixes of the removed spec files cited in `apps`, `packages`, `scripts` | yes |
| `terms` | business terms, as words or identifier parts (`swipe` hits `SwipeCard`, `SUPER_LIKES`) | yes |
| `review` | generic words other products also use (`matches`, `deck`, `boost`, `gender`) | no, review every hit |

A hit that is reviewed and stays goes into `ALLOW` with its reason. A term is dropped only when
the fork keeps the module it names (§3.5), never to silence a hit.

- [ ] `pnpm check:strip` passes; every hit of the `review` group is reviewed.
- [ ] `ls apps/api/src/modules` lists only kept modules; the `MODULE_LAYER` numbers and ENG-471 agree.
- [ ] `apps/api/prisma/migrations` holds one new `baseline` (and only new migrations after it,
      ENG-563); the ENG-400 diff check is clean.
- [ ] `pnpm --filter api check:user-data` passes.
- [ ] `pnpm format:check`, `pnpm typecheck:all`, `pnpm lint:names`, `pnpm check:i18n`,
      `pnpm lint:spec`, `pnpm check:docs`, `pnpm task check`, `pnpm gen:check` pass.
- [ ] `pnpm verify`, `pnpm --filter api test:e2e` (the strip's final gate, ENG-565) and
      `pnpm e2e:web` pass; the API and the worker boot.
- [ ] The mobile dev client is rebuilt; icons regenerated; new bundle id, scheme and EAS project.
- [ ] New Sentry, PostHog, OAuth, Twilio, S3, mail and store accounts in the `.env` files.
- [ ] `SUMMARY.md`, the spec `_index.md`, `CLAUDE.md` and `README.md` describe Acme.
- [ ] `apps/specs/specs/tasks/` holds only `acm-*` plans; `mockups/` holds the new design.
