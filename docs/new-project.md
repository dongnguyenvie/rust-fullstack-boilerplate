# Start a new project from this repo

How to start a new product from this monorepo: clone it, rename it, strip the Heart Flint business,
keep the foundation, and then plan and build the new business with the in-repo task system. Written
for the owner and for agents working the clone plan. Rules are cited by ID (`engineering.md`);
commands are the ones in `package.json` files and `scripts/` (ENG-536).

Examples use `acme` (kebab-case name), `Acme` (display name) and `ACM` (task prefix). Replace all
three with the new project's names.

## 0. Intake: the agent asks first

An agent that starts a new project from this repo asks before it clones, renames, strips or plans
anything: a wrong name, a module kept by mistake or a plan cut the wrong way costs every worker of
the run. It asks only what the code, the spec and this guide cannot answer, in short rounds of at
most four questions (a question tool with 2–4 options and the recommended one first, when the agent
has one), each option saying what it changes. It never starts §3.1 on an answer it guessed.

**Round 1: the product.** Answers go into `SUMMARY.md` (§3.3, then §5) and the spec `_index.md`.

| Ask | Why | Default when the owner has no view |
|---|---|---|
| Names: kebab name, display name, task prefix (`acme`, `Acme`, `ACM`) | §3.2, §3.3 | none, always asked |
| What the product is, in one or two lines, and who uses it (members, staff, both) | `CLAUDE.md`, `SUMMARY.md` | none, always asked |
| Platforms: web app, iOS / Android app, admin console | which of `apps/web`, `apps/mobile` stay whole | all three |
| MVP: the 3–7 features of the first release, and what is explicitly out | the business plans of §5 | none, always asked |
| Money: nothing paid, or paid through the app stores only (SUMMARY.md principle 7) | `subscriptions` store plumbing, §2 | nothing paid |
| Markets: locales (EN / VI today), the product time zone (ENG-89) | i18n keys, `PRODUCT_TIME_ZONE` | EN default, VI, `Asia/Ho_Chi_Minh` |

**Round 2: the foundation.** Answers are the borderline decisions of §2; they go into the strip
plan's *Decisions* (§4) and `scripts/strip-terms.mjs` (§3.5).

| Ask | Why | Default |
|---|---|---|
| Sign-in methods: email OTP, phone SMS, Google, Apple, Facebook | `auth` keeps them all; unused providers lose their config, buttons and copy | email OTP, Google, Apple |
| Which borderline modules stay: `photos`, `moderation` (slim or full), `safety`, `subscriptions`, `chats` (messages only, or calls too) | §2 *API modules*, and their web / mobile features | the bold default of §2 (remove) |
| History: a fresh repo, or keep this repo as `upstream` to cherry-pick foundation fixes | §3.1 | fresh |
| Deploy: one process (`DEPLOY_MODE=single`, memory drivers) or several replicas on Redis (`cluster`, `cmd/worker` beside the API) | ENG-488, ENG-569 | `single` until the first real load |
| Accounts that already exist: Sentry, PostHog, S3 bucket, SMTP / SES, Twilio, OAuth clients, store accounts | §3.3 *Accounts*; a missing one stays a stub (dev) or blocks production (ENG-576) | none yet: dev stubs |

**Round 3: how the work is split and run.** Answers go into the plans (`task-plan`) and the run
(`task-coordinate`).

| Ask | Why | Default |
|---|---|---|
| Plans: the strip first (ACM-1, §4), then one plan per business area or feature; or one plan for the whole MVP | the order of §4 and §5 | the strip, then one plan per area |
| Runner: Orca workers, subagents, or one agent phase by phase (`task-run`) | `task-coordinate` *Runner* | Orca workers when the owner runs Orca |
| Parallel workers at once | a wave is 3–4; more workers finish sooner and merge with more conflicts on shared wiring | 4 |
| Models: opus for spec, design, wiring and concurrency, sonnet for modules and screens, haiku for exact fixes and copy | each phase's `model` (ENG-538) | as listed |
| Tests: fast gates while implementing and one test phase at the end, or tests per phase | ENG-441 | one test phase at the end |
| Merge: one pull request per plan, merged by the owner, or merged by the agent once every gate passes | the end of `task-coordinate` | merged by the owner |
| Language the agent replies in, and the language of the spec | chat vs files | the owner's language in chat, English in files |

Then the agent writes the answers back as one short brief (product line, MVP, modules kept, sign-in
methods, deploy mode, how the plans are cut and run) and asks for a yes. That brief becomes the
first line of `CLAUDE.md` and the product paragraph of `SUMMARY.md` (§3.3), the *Decisions* of
ACM-1 (§4) and the scope of the first business plan (§5). An answer that changes later is recorded
with `pnpm task decide <plan> "…"`, never only in chat.

Before the first business plan (§5) the agent asks a second, deeper round per area, again only what
the owner has not written down: the main entities and their states, the flows a member goes
through, roles and permissions of staff, what is notified (push, email, realtime), limits and
quotas, and what the admin console must show. The answers become spec rules first (ENG-531), then
the plan.

## 1. Outcome

- A new repo (`acme-platform`, default branch `master`, remote `origin`) with the same stack, layout,
  rules and gates: Go REST API (Gin, huma, GORM, goose), Nuxt web app and admin console, Expo app,
  spec hub, `@repo/core`, `@repo/email`, generators, gates and `pnpm task`.
- Working foundation: member sign-in (email OTP, Google, Apple, Facebook, phone SMS), device
  sessions, consent, account deletion and purge, data export, file uploads to S3, push tokens and
  delivery, transactional and marketing email, the queue with its workers, realtime over one
  WebSocket, i18n EN/VI, Sentry and PostHog, maintenance mode and force update, legal pages, support
  requests, admin console (password + TOTP, RBAC, audit log, admin accounts, settings, legal,
  support, users).
- No Heart Flint business code, models, enums, strings, spec rules or branding (`pnpm check:strip`
  passes, ENG-561); one fresh baseline migration; every gate green (§3.11).
- A first plan for the new business in `apps/specs/specs/tasks/` (§5).

Do the strip once. When it is done, keep the result as a template (a tagged commit or its own repo)
so the next project only renames. The strip is also a reading of this repo's architecture
(`docs/api-architecture.md`): a module is deleted by removing its folder, its line in
`internal/app/modules.go` and the adapters other modules wrote to consume it, and the compiler lists
what is left.

## 2. Keep, remove, adapt

**Keep**: generic foundation, rename only. **Adapt**: keep the module, cut the dating parts.
**Borderline**: decide per product; the default is in bold. **Remove**: Heart Flint business. Every
row was checked against the code, not the name.

### API modules (`apps/api/module`)

`internal/app/modules.go` builds the modules in dependency order and hands each one the providers
it consumes (`docs/api-architecture.md` *Consumer-declared interfaces and the wiring*). The last column says what
else in `internal/app` reads the module.

| Module | Decision | What it holds, what to cut, who reads it |
|---|---|---|
| `files` | Keep | Presign, confirm, attach, release, orphan cleanup. Trim `FileFeatureType` in `@repo/core` and `internal/enum/file_media.go` to the features left (`SUPPORT_SCREENSHOT` stays). Read by `photos`, `chats`, `support`, `moderation` through `filesport.Files` |
| `appconfig` | Keep | Min app version, maintenance mode, legal documents. `auth` takes its `Legal()` |
| `auth` | Keep | Email OTP, Google / Apple / Facebook, phone OTP (Twilio, stub, or the `email` demo sandbox, ACC-155), device sessions, consent. Takes `auth.Providers{BanList, Appeals, Legal}`: the first two are answered by `moderation` through `authBans` / `authAppeals` in `internal/app/adapters_auth.go` (pitfall 1) |
| `support` | Keep | Support requests, screenshots through `files`, admin queue, mails. Re-word `SupportCategory` |
| `users` | Adapt | Keep account, identities, email / phone change, delete + purge, data export, locale, last-active, `registry.go`. Cut birthday, gender, `interestedIn`, location, underage block, passports, the dating onboarding steps. It takes `Photos`, `Entitlements`, `AdminIndex` and `Exports` providers (`adapters_users.go`, pitfall 3) |
| `admin` | Adapt | Keep sign-in (password + TOTP), RBAC, admin accounts, audit log. Metrics and the member detail sections come from other modules as `admin.Providers{Sources, Sections}`: drop the ones of removed modules |
| `realtime` | Keep | `GET /v1/realtime`. `realtime.New(d, ch)` takes `chats` as an event source: with `chats` removed it is `realtime.New(d)` and the event `oneOf` of the operation holds only what is left |
| `notifications` | Adapt | Keep push tokens, push delivery, marketing (consent, campaigns, unsubscribe, SES / SNS events). Cut the dating notification types and the push gate's `notifications.Providers` fields `Blocks`, `Matches`, `Chats`, `Swipes`, `Verifications` (it reads those modules through their ports) |
| `photos` | Borderline, **remove** | Profile photos, HEIC to JPEG, metadata strip, blur copies, profile video. Keep only for a user photo gallery; plain uploads use `files` |
| `moderation` | Borderline, **remove** | Ban list, warn / suspend / ban / restore, appeals, photo and video screening, selfie verification. Keep a slim version (ban list, member actions, appeals) for a product with user content |
| `safety` | Borderline, **remove** | Block, report with snapshots, contact blocking, user flags. A social product re-specs it |
| `subscriptions` | Borderline, **remove** | App Store / Google Play verification, store notifications, entitlements (reusable) plus tiers, promo codes, invites, consumables (dating). Keep the store plumbing only if the app sells through the stores, then re-spec the tiers |
| `chats` | Borderline, **remove** | Conversations per match, messages, photos, voice, typing, read receipts, LiveKit calls, spam classifier |
| `profiles`, `discovery`, `swipes`, `matches` | Remove | The dating core |

Adapters in `internal/app` follow their modules: one `adapters_<consumer>.go` per consumer
(`adapters_users.go` holds the member data export and the admin index, `adapters_auth.go` the ban
list and appeals), each mapping types only, with the `<consumer>Late` holders where two modules
need each other. Keep the ones whose provider and consumer both stay.

### Components, common, middleware

| Path | Decision |
|---|---|
| `component/{cache,pubsub,queue,ratelimit,realtime,audit,crypto,hasher,tokenprovider,mailer,sms,push,uploadprovider,observability}` | Keep |
| `component/{imageproc,screening,faceverify,storeverify}` | With `photos`, `moderation`, `subscriptions` (the `Deps` fields `Images` and `Stores` go with them in `internal/platform/deps.go` and `internal/app/deps.go`) |
| `common/*`, `middleware/*`, `internal/{config,platform}` | Keep; trim the env groups of removed components in `internal/config` and `.env.example` (ENG-405) |
| `internal/enum` | Keep `auth`, `admin`, `permission`, `rbac`, `role_name`, `support`, `marketing`, `notification`, `file_media` (trim), `member` (drop `Gender`, onboarding steps); remove `chat`, `photo`, `profile`, `swipe`, `safety`, `moderation`, `subscription` with their modules, and the matching `@repo/core` files (ENG-574) |
| `common/apperror/codes.go` | Keep the generic and account codes; delete the groups of removed modules together with their `ErrorCode` groups in `@repo/core` (`check:enums` fails if they differ) |

### Database (`apps/api/migrations`, `cmd/seed`)

There is one baseline migration, `20261031120000_baseline.sql`, with the CREATE TABLEs of every
module and, at the end, the hand-written CHECKs (ENG-401).

| Tables | Decision |
|---|---|
| `admin_*`, `app_configs`, `legal_documents`, `identities`, `sessions`, `consents`, `files`, `support_requests`, `daily_metrics`, `data_exports` | Keep |
| `users` | Adapt: drop the dating columns |
| `push_tokens`, `notification_preferences`, `marketing_*`, `email_suppressions`, `campaigns`, `campaign_deliveries` | Keep; re-type `notification_preferences` |
| `underage_blocks`, `passports`, `passport_recents` | Remove |
| `photos`, `profile_videos`, `photo_reviews`, `moderation_*`, `ban_*`, `verification_requests`, `blocks`, `reports`, `report_snapshots`, `user_flags`, `contact_*`, `offensive_send_confirmations`, `store_*`, `entitlements`, `promo_*`, `invite_codes`, `referrals`, `balance_ledger_entries`, `conversations`, `conversation_members`, `messages`, `call_sessions` | With their module |
| `profiles`, `discovery_preferences`, `profile_prompts`, `connected_accounts`, `boosts`, `top_picks`, `swipes`, `swipe_rewinds`, `matches` | Remove |
| `module/users/registry.go` | Drop the rows of removed tables (`check:user-data` fails on a listed table that does not exist) |
| `cmd/seed/main.go`, `reference.go` | Keep (legal v1, app config, first admin, ENG-403) |
| `cmd/seed/demo.go`, script `seed:demo`, `SEED_DEMO*` env | Remove (ENG-404) |

### Packages

| Path | Decision |
|---|---|
| `packages/core/src/lib` | Keep `dayjs.ts`, `time.ts`; `text-rules.ts` (contact-info checker, PRO-70..74) only with user-written text |
| `packages/core/src/enums` | Keep `auth`, `admin` (trim `AdminMetric`), `permission` + `role-name`, `support`, `marketing`, `notification` (re-type), `file-media` (trim); `member` keeps `Locale`, `DataExportStatus`, drop `Gender`, `OnboardingStep`. Remove `chat`, `photo`, `profile`, `swipe`, `safety`, `moderation`, `subscription` with their modules |
| `packages/core/src/constants` | Keep `auth`, `rbac` (trim to the permissions left), `support`, `marketing`, `member` (drop the age limits), `file-media`; adapt `error-code` (keep generic and account codes) and `analytics-event` (the funnel is dating); remove `chat`, `discovery`, `icebreaker`, `match`, `profile`, `safety`, `subscription` |
| `packages/email/src/templates` | Keep `otp-code`, `admin-invite`, `email-changed-notice`, `data-export-ready`, `support-request-*`, `marketing-campaign`, `sms-sandbox`; `appeal-decided` goes with moderation; rebrand `theme.ts`. Re-run `pnpm --filter @repo/email export:go` after any change (pitfall 4) |
| `packages/repo-skills` | Keep: `pnpm task`, skills `task-plan`, `task-run`, `task-coordinate`; edit `tasks.config.json` (§3.2) |
| `packages/eslint-config`, `jest-config`, `typescript-config` | Keep |

### Web (`apps/web/app`)

| Path | Decision |
|---|---|
| `core/` (api, session, observability, events, navigation), `shared/`, `layouts/`, `middleware/`, `plugins/`, `../server/` | Keep |
| `shell/` | Adapt: nav items and the logo link point at `ROUTES.app.discover` |
| Features `auth`, `legal`, `support`, `marketing`, `settings` (adapt), `onboarding` (adapt) | Keep |
| Features `admin`, `admin-accounts`, `admin-audit`, `admin-config`, `admin-legal`, `admin-support`, `admin-campaigns` | Keep |
| Features `admin-users`, `admin-metrics`; page `admin/index` (dashboard reads `admin-queues`) | Adapt |
| `admin-queues` (reports, photos, flags, verifications, appeals), `admin-ban-list`, page `appeal` | With moderation and safety |
| `subscriptions`, `admin-promo-codes`, pages `invite/[code]`, `app/invite`, `app/settings/subscription` | With subscriptions |
| `photos`, `chat`, `calls` | With their API module |
| `discover`, `matches`, `profile`, `profile-card`, `safety`; pages `app/{discover,explore,likes,top-picks,matches,chats,profile,safety}` | Remove |
| Public pages `index`, `terms`, `privacy`, `support`, `maintenance`, `unsubscribe`, `design-system`, `sign-in/*` | Keep; `community-guidelines` only with user content |
| `core/api/__generated__/{member,admin}/<tag>/` | Generated by Orval from `apps/api/openapi.yaml`; it follows the API modules once the tag lists of `orval.config.ts` are trimmed (§3.8) |

### Mobile (`apps/mobile`)

| Path | Decision |
|---|---|
| `src/core` (api, session, observability, i18n, navigation, config), `src/shared`, `src/i18n` | Keep; `src/core/brand.ts` is the identity (§3.3) |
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
| `apps/api/tools/*`, `apps/api/scripts/test-stack.sh` | Keep; rename the test stack's containers and ports if the original runs on the same machine (pitfall 5) |
| `apps/specs` (spec hub, `/tasks` board) | Keep |
| Spec `engineering.md`, `app-settings.md`, `web-shell.md` | Keep, adapt examples and routes |
| Spec `accounts.md`, `admin.md`, `notifications.md`, `web.md` | Adapt (onboarding links, screens, metrics, `NTF` types, web parity and dating screens; `MKT`, public pages, sessions and tokens stay) |
| Spec `_index.md` | Rewrite product, glossary, principles, constants, module map; keep *Spec conventions* |
| Spec `profile`, `discovery`, `matching`, `chat`, `safety` `.md`; `moderation`, `subscriptions` by decision | Remove with the module. The file of a kept module stays, a borderline one kept by decision included: its cut rules become withdrawn stubs (ENG-562) |
| `apps/specs/specs/tasks/hf-*` | Remove (old plans) |
| `mockups/heart-flint-redesign.html`, `docs/design-guidelines.md` palette | Replace with the new design |
| `.github/workflows/api-image.yml`, `apps/api/Dockerfile`, `docker-compose.*`, `.env*.example` | Keep, rename |

## 3. Procedure

Run the steps in order; each ends with its gate. Steps 3.1–3.5 are done by hand on `master`, before
the plan; steps 3.6–3.11 are the phases of the clone plan (§4), on its plan branch. The product line
of `CLAUDE.md` and `SUMMARY.md` changes in 3.3, on `master`, before any agent works the plan
(ENG-564).

### 3.1 Clone

Fresh history (default: no Heart Flint history in the new product):

```sh
git clone --depth 1 https://github.com/dongnguyenvie/go-ts-boilerplate.git acme-platform
cd acme-platform && git rev-parse --short HEAD     # note the source commit
rm -rf .git && git init -b master && git add -A && git commit -m "chore: start from go-ts-boilerplate <sha>"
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
| Containers and DB | `docker-compose.dev.yml` (`container_name` ×5, `POSTGRES_DB`, bucket), `docker-compose.full-dev-deploy.yaml` (image, DB, network), `apps/api/Dockerfile` header comments |
| Env examples | `apps/api/.env.example` (`DATABASE_URL`, `S3_BUCKET`, `MAIL_FROM`, `MARKETING_MAIL_FROM`, `SUPPORT_INBOX_EMAIL`), `apps/web/.env.example` (`SENTRY_PROJECT`), `apps/mobile/.env*.example`, `.env.deploy.example` |
| API identity | the same defaults in `apps/api/internal/config/config.go` (`DATABASE_URL`, `MAIL_FROM`, `MARKETING_MAIL_FROM`), the OpenAPI title and the `service` of `/healthz` (`internal/app`), the WebSocket subprotocol `heartflint.realtime.v1` in `component/realtime/realtime.go`, `apps/web/app/core/api/realtime.ts` and `REALTIME_PROTOCOL` in `apps/mobile/src/core/brand.ts` (change all three together), the demo seed domain in `cmd/seed/demo.go`. The Go module name `api` stays |
| Mobile identity | `app.json` (`name`, `slug`, `owner`, `scheme`, bundle id, package, colours, `extra.eas.projectId` → new EAS project), `eas.json` (API URLs), `src/core/brand.ts` (scheme, app id, storage prefix `hf.`), `src/shared/theme/colors.ts`; icons with `pnpm --filter mobile brand:assets` |
| Web identity | `i18n/locales/{en,vi}.json` `brand.name`, `app/assets/css/main.css` tokens |
| Email | `packages/email/src/theme.ts`, footer and copy in `templates/`, then `pnpm --filter @repo/email export:go` |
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

Toolchain: Node 24.22 (`.nvmrc`), pnpm 10, Go 1.27 (`apps/api/go.mod`), Docker.

```sh
pnpm run setup        # env files, dev containers, install, pnpm generate, goose migrations, Go seed
pnpm typecheck:all    # includes pnpm check:go
```

Commit (`chore: rename to Acme`) and push. Every later failure is then the strip's, not the clone's.

### 3.5 Plan the strip

Write the borderline decisions (§2), as the owner answered them in §0 round 2, into the plan, then create the phases: §4. Edit
`scripts/strip-terms.mjs` to the same decisions (drop the terms and rule prefixes of every module
you keep) and run `pnpm check:strip` once: the hit count per group is the strip's baseline
(ENG-561). Commit the plan and the term list alone and push them before any code (ENG-539).

### 3.6 API: remove the business modules

Go lets the compiler find what is left, so the order is: cut the leaf modules, build, follow the
errors. Start with the modules nothing else consumes (`chats`, `matches`, `swipes`, `discovery`,
`profiles`, then `moderation`, `safety`, `subscriptions`, `photos` as decided):

1. Delete `module/<m>/` for every removed module (its `_test.go` files go with it).
2. `internal/app/modules.go`: drop its `New` and the `Providers` fields of the consumers that took its port
   (and the `admin.Providers` `Sources` / `Sections` and `realtime.Providers` `Sources` entries). This is the one module list; `go build ./...` names every call site left.
3. `internal/app/adapters_<consumer>.go`: delete the adapters of removed modules; adapt the ones
   whose consumer stays (`users` export and admin index in `adapters_users.go`). Bind the ports of
   kept consumers whose provider is gone to a no-op in their `adapters_<consumer>.go` (pitfall 1).
4. `module/users/registry.go`: drop the rows of the removed tables; `module/<kept>/model/jobs.go`
   and `Jobs` lose the listeners and schedules of removed topics.
5. Components that served only removed modules (`imageproc`, `screening`, `faceverify`,
   `storeverify`): delete them, their `platform.Deps` fields and `internal/app/deps.go` lines,
   their env groups in `internal/config` and `.env.example`.
6. `internal/enum` and `common/apperror/codes.go` together with `packages/core` (enums, constants,
   `ErrorCode` groups): `pnpm --filter api check:enums` must pass (ENG-574).
7. Migrations: §3.7.
8. Citations, right away (ENG-562): `pnpm check:strip --group prefixes apps/api packages` prints
   every code comment still citing a removed rule prefix, and `pnpm lint:spec` lists the undefined
   IDs cited in code once the spec phase is merged (pitfall 11). Fix them in this phase: later,
   nobody owns `apps/api` and they pile up.
9. Kept-module tests, last (ENG-563): `pnpm --filter api test` once. `go vet` (part of `typecheck`)
   compiles the `_test.go` files, but a fake of a removed interface, a seed value or an enum value
   fails only at run time. Fix a test that fails on stripped wiring or values here; a failure in
   kept behaviour goes to the test phase as a note. In `internal/testutil`, delete the builders and
   the suites of removed modules and the dating onboarding helper; booting the app, the clients,
   accounts and the per-suite reset stay (ENG-565, ENG-566).

Gate: `pnpm generate` (core and email builds, the template export, `openapi.yaml`, both Orval
outputs), `pnpm check:go`, `pnpm check:strip apps/api` (every hit removed or moved to `ALLOW`
with a reason), and step 9.

The client gates go red in this phase and stay red until the web and mobile phases are merged
(ENG-564): `openapi.yaml` no longer has the tags and models their `orval.config.ts` and imports
name, so `pnpm check:api:web`, `pnpm check:api:mobile`, both `api:generate`, `pnpm --filter web
check-types`, `pnpm --filter mobile typecheck` and `pnpm typecheck:all` fail on the plan branch.
That is expected; the plan branch reaches `master` only through its pull request (§4).

### 3.7 Database: one new baseline

There is no deployed database yet, so the old baseline is replaced, not migrated (ENG-400 keeps one
`baseline` for the final schema). Do it **once**, in the API phase, while the baseline is the only
migration (ENG-563). From then on every schema change, a later strip phase, a fix phase or a
follow-up ticket included, is a new migration (`pnpm gen api:migration <module> <what_snake>`),
never a second regeneration: other branches and every developer database already hold the new
baseline.

1. Edit `migrations/20261031120000_baseline.sql` in place: delete the `CREATE TABLE`s, indexes and
   constraints of the removed tables, the dating columns of `users`, and the CHECKs of the
   hand-written part (ENG-401, e.g. `matches_pair_ordered_check`) that name them; rewrite the
   header comment (it describes the NestJS-era origin of the file) for the new product. Keep the
   `-- +goose Up` / `Down` markers; the `Down` drops what `Up` creates.
2. Rename the file's timestamp if the fork wants its own baseline date (the name stays
   `<YYYYMMDDHHMMSS>_baseline.sql`).
3. Start from empty databases: `docker compose -f docker-compose.dev.yml down -v &&
   docker compose -f docker-compose.dev.yml up -d`, then `pnpm --filter api db:migrate` and
   `pnpm --filter api seed`. `down -v` empties the local volumes (dev data only).

Update ENG-401's list. Gate: `pnpm --filter api check:migrations`, `pnpm --filter api
check:user-data`, and a clean `db:migrate` + `seed` on the empty database.

### 3.8 API contract and the Orval outputs

The clients are generated from the contract, so nothing is deleted by hand under `__generated__`
(gitignored, ENG-545):

1. `pnpm --filter api openapi` writes `apps/api/openapi.yaml` from the stripped API.
2. `apps/web/orval.config.ts` (`MEMBER_TAGS`, `ADMIN_TAGS`) and `apps/mobile/orval.config.ts`: drop
   the tags of removed modules. `pnpm check:api:web` / `pnpm check:api:mobile` also fail on a
   generated tag no feature uses.
3. `pnpm --filter web api:generate` and `pnpm --filter mobile api:generate` (both are part of
   `pnpm generate`).

Gate: the client gates stay red until §3.9 removes the code that imported the removed tags.

### 3.9 Web and mobile

- Create the landing first: web `pnpm gen:page app/home --layout app --title "Home"`; mobile
  `pnpm gen mobile:feature home`, `pnpm gen mobile:screen "(tabs)/home" --feature home`, then the
  tab in `app/(tabs)/_layout.tsx`. Repoint every `discover` default (pitfall 9).
- Delete the removed features, pages and views (web) and features and routes (mobile); trim the
  shell nav, `ROUTES` / `routes`, `ADMIN_NAV`, `nuxt.config.ts` `i18n.pages`. The composables and
  hooks of removed features go with them; the generated tags they used are already gone (§3.8).
- Realtime: the event handlers in `core/api/realtime.ts` and the feature hooks that subscribe to
  events of removed modules (`match.created`, the chat events) go too.
- i18n: web namespaces in `i18n/locales/{en,vi}.json` (`discover`, `profileCard`, `profile`,
  `matches`, `subscriptions`, `chat`, `calls`, `safety`, `photos`); mobile `src/features/<x>/i18n`
  goes with the feature (ENG-84..88, ENG-111..113).
- Mobile: drop the native plugins and their `PERMISSION_OPTIONS` in `app.config.ts`, remove the
  dependencies by name; a native change means a dev client rebuild (`pnpm --filter mobile ios`,
  ENG-535).

Gate, per app (ENG-564):

- Web: `pnpm --filter web check-types` (runs `check:api:web` and `check:web-structure` first),
  `pnpm check:deps`, `pnpm check:errors`, `pnpm check:i18n`, `pnpm lint:names`,
  `pnpm check:strip apps/web`.
- Mobile: `pnpm --filter mobile typecheck`, `pnpm check:api:mobile`,
  `pnpm --filter mobile check:structure`, `pnpm --filter mobile lint:unused`, `pnpm check:i18n`,
  `pnpm lint:names`, `pnpm check:strip apps/mobile`. The structure check and `lint:unused` (knip)
  are the ones that find the files, exports and dependencies a deleted feature left behind; a
  typecheck does not.

### 3.10 Email, seeds, smoke, generators

- Remove email templates of removed modules from `packages/email/src/templates`, their exports and
  the Go side that sends them (the template names are strings in the modules' `biz`); rebrand; then
  `pnpm --filter @repo/email export:go` (pitfall 4).
- Remove the demo seed (`cmd/seed/demo.go`, `seed:demo`, ENG-404) and its env block (ENG-405).
- `scripts/e2e-web/smoke.mjs`: the SQL that skips onboarding sets dating columns (pitfall 8).
- `scripts/gen/check.mjs` and the `example:` strings in `scripts/gen/index.mjs` (pitfall 7).

Gate: `pnpm --filter @repo/email check-types`, `pnpm gen:check`,
`pnpm check:strip packages/email scripts apps/api/cmd`.

### 3.11 Spec and docs

- Spec (ENG-562): delete only the files of removed modules; the file of every kept module stays,
  a borderline module kept by decision included (`subscriptions.md` when the store plumbing stays,
  `moderation.md` for a slim moderation). Rewrite `_index.md` (product placeholder until §5; the spec
  map is built from the `prefixes` front-matter of the files that stay, so deleting a file drops its
  prefix, ENG-92, ENG-541). In a kept file, prune by withdrawing: a cut
  rule keeps its row as `| SUB-19 | (withdrawn) |` (`_index.md` *Spec conventions*), so code that
  still cites it resolves and no later rule reuses the ID (`pnpm lint:spec` fails on a stub
  rewritten with new text, ENG-540); kept rules keep their IDs (code cites
  them). New rules take the next free number above the stubs.
- Docs: worked examples in `docs/api-architecture.md` (the `matches` module), `web-architecture.md`,
  `mobile-architecture.md`, the module list of `docs/codebase-summary.md`, the app rows of the
  root `CLAUDE.md`, `apps/api/README.md`, package READMEs, `SUMMARY.md` (the new
  product or a foundation feature list). Keep this guide until the strip is done (the phases cite
  it), then delete it or rewrite it for the new product.

Gate: `pnpm lint:spec`, `pnpm check:docs`, `pnpm check:strip apps/specs docs`, then the full set:
`pnpm format && pnpm format:check`, `pnpm typecheck:all`, `pnpm lint:names`, `pnpm check:i18n`,
`pnpm task check`, `pnpm check:strip`.

### Pitfalls found in the code

| # | Pitfall | Fix |
|---|---|---|
| 1 | A consumer interface whose provider module is gone still has a field in the module's `Providers`; `provide` stops the boot naming a nil field (and `cmd/openapi` with it), a no-op or the field's removal fixes it. `auth.Providers{BanList, Appeals, Legal}` is the case: `moderation` answers the first two (`authBans`, `authAppeals` in `internal/app/adapters_auth.go`); `users.Providers` has `Entitlements`, `Photos`, `AdminIndex` | Bind a no-op in the consumer's `internal/app/adapters_<consumer>.go` that answers the neutral value (not banned, no appeal offer, free tier, no photos) with a `// TODO(<task id>)`, or keep a slim `moderation` (ENG-570); boot the API and the worker in the test phase |
| 2 | Consumers of `subscriptions.Entitlements()`: `profiles`, `discovery`, `swipes`, `matches`, `users` | Remove the `Providers` field with them, or keep `subscriptions` |
| 3 | `users` export sources (`usersExports` in `internal/app/adapters_users.go`), the admin member index and detail sections, and the `AdminMetric` sources read business tables of other modules | They fail to build once the module is gone; adapt user detail, the export and `AdminMetric` (keep the sources of kept modules only) |
| 4 | The mailer renders `packages/email` templates exported to `component/mailer/templates/gen` (gitignored): after deleting or renaming a template, a stale or empty `gen/` means a send fails with `ErrNotGenerated` (a 500) while `go build` still passes | `pnpm --filter @repo/email export:go` after every template change; `pnpm generate` runs it; a fresh worktree needs `pnpm generate` before any HTTP test |
| 5 | `apps/api/scripts/test-stack.sh` starts `go-ts-test-postgres`, `-minio`, `-mailpit` on fixed host ports 55432, 59000/59001, 51025, 58025 and the API on 7101; `pnpm --filter api test:http` needs `HF_HTTP_TESTS=1` (the `test:http` script sets it) | Rename the containers and ports in the fork if two stacks run on one machine; the HTTP tests stay out of `typecheck:all` (ENG-441) |
| 6 | huma panics when two Go types share an OpenAPI schema name (e.g. two modules each declaring `Item`): `pnpm --filter api openapi` and `check:openapi` fail with the two type names. Removing a module can free a name, adding a feature can reuse one. Orval also emits a duplicate when a query parameter and a schema property share an enum name (`legalDocument` `locale`, patched by `fixSpec` in `apps/web/orval.config.ts`) | Give one of the two types a distinct schema name; keep the `fixSpec` patch or fix the names |
| 7 | `scripts/gen/check.mjs` uses the `matches` module and `chats` events for its samples | Point the samples at a kept module (`users`, `support`); keep the `// gen:store` / `// gen:operations` / `// gen:jobs` markers in any module you want to generate into (a module without them is not on the convention and the generator stops) |
| 8 | `scripts/e2e-web/smoke.mjs` sets the member ACTIVE plus the deck basics and a location in SQL (`psql` on the PATH, the API env exported) | Write the new `users` columns |
| 9 | Sign-in lands on `discover`: web `features/auth/auth-redirect.ts`, `pages/app/index.vue`, `shell/app-rail.vue`, `shell/app-tab-bar.vue`, `shell/public-header.vue`; mobile `src/core/navigation/links.ts`, `features/auth/screens/start-screen.tsx`, the onboarding location step | Generate the home page / tab first, then repoint |
| 10 | Sign-up creates the member as `ONBOARDING` (`auth` biz); the clients route on it (web `features/auth/auth-redirect.ts`, mobile `features/auth/hooks/use-auth-route.ts`), marketing audiences filter on it, account restore falls back to it | Keep a minimal onboarding (name) that sets `ACTIVE`, or create members `ACTIVE` and drop the routing |
| 11 | `pnpm lint:spec` knows only the prefixes the spec files declare (ENG-92, ENG-541): once a removed module's file is gone, code citing its prefix is no longer an "undefined ID" | `pnpm check:strip --group prefixes` finds those citations; the advisory "undefined IDs" list shows citations of deleted rows of kept prefixes |
| 12 | ENG rules use business modules as examples: ENG-401, ENG-91, ENG-109, ENG-122, ENG-123, ENG-517 | Rewrite ENG-401 now; the rest when touched |
| 13 | The realtime events of removed modules are a `oneOf` on `GET /v1/realtime` that Orval turns into client types; `realtime.New(d, ch)` lists `chats` as a source | Drop the source in `modules.go`; the web and mobile realtime handlers that matched on the removed `type`s fail typecheck after `api:generate` |

## 4. The clone as a task plan

After §3.5, in the new repo (prefix `ACM`, empty board, so the plan is `ACM-1`):

```sh
pnpm task new "Strip Heart Flint to the foundation" --slug foundation-strip --priority P0
# edit plan.md: the §0 brief, the borderline decisions of §2 (§0 round 2) and a link to docs/new-project.md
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
| ACM-1.2 api | §3.6 (steps 1–9), §3.7 | §3.6 gate (with `pnpm --filter api test` once, ENG-563), §3.7 gate |
| ACM-1.3 web | §3.8 (web `orval.config.ts`), §3.9 for web | §3.9 web gate |
| ACM-1.4 mobile | §3.8 (mobile `orval.config.ts`), §3.9 for mobile | §3.9 mobile gate: `pnpm check:api:mobile`, `pnpm --filter mobile check:structure` and `pnpm --filter mobile lint:unused` included |
| ACM-1.5 infra | §3.10 | §3.10 gate |
| ACM-1.6 docs | §3.11 docs part | `pnpm check:docs`, `pnpm check:strip docs` |
| ACM-1.7 test | `pnpm verify`, `pnpm --filter api test:http`, `pnpm gen:check`, `pnpm e2e:web`; boot `pnpm --filter api dev` and the worker (`go run ./cmd/worker` in `apps/api`) | each bug: `pnpm task fix ACM-1.7 "<wrong behaviour>" --area <area>` |

The strip goes by layer, not by vertical (ENG-564). The API is one phase on purpose. Removing a
module breaks the kept modules that read it (`notifications` imports `chats` and `matches`, `admin`
reads their tables, `users` imports `photos`), so no slice of the strip passes the API gate alone;
and the phase owns the shared wiring (`internal/app/modules.go` and the `adapters_<consumer>.go` files, `@repo/core`, the
`users` registry) that parallel workers must not race on (ENG-537). A strip per vertical (one module across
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

0. **Ask**: the second intake round of §0 for the area (entities, flows, roles, notifications,
   limits, admin); nothing is specified on a guess.
1. **Product**: write `SUMMARY.md` (what, MVP features, decisions) and the spec in
   `apps/specs/specs/acme/`: product, glossary, principles, one file per area that declares its rule
   prefix and what it covers in its front-matter (`prefixes`, `covers`), which is its spec-map row,
   so parallel spec phases never edit a shared table (ENG-531, ENG-92, ENG-541).
2. **Plan**: the `task-plan` skill per feature or area ("plan <feature>"): a plan, worker-sized
   phases with `area`, `model`, `brainstorm`, one test phase last (ENG-538, ENG-539, ENG-441), cut
   and run the way the owner chose in §0 round 3.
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
- [ ] `ls apps/api/module` lists only kept modules, and `internal/app/modules.go` builds exactly those.
- [ ] `apps/api/migrations` holds one new `baseline` (and only new migrations after it, ENG-563);
      `pnpm --filter api check:migrations` and `check:user-data` pass on it.
- [ ] `pnpm check:go` passes (format, lint, typecheck, structure, openapi, enums, user-data,
      migrations).
- [ ] `pnpm format:check`, `pnpm typecheck:all`, `pnpm lint:names`, `pnpm check:i18n`,
      `pnpm lint:spec`, `pnpm check:docs`, `pnpm task check`, `pnpm gen:check` pass.
- [ ] `pnpm verify`, `pnpm --filter api test:http` (the strip's final gate, ENG-565) and
      `pnpm e2e:web` pass; the API and the worker boot.
- [ ] The mobile dev client is rebuilt; icons regenerated; new bundle id, scheme and EAS project.
- [ ] New Sentry, PostHog, OAuth, Twilio, S3, mail and store accounts in the `.env` files.
- [ ] `SUMMARY.md`, the spec `_index.md`, `CLAUDE.md` and `README.md` describe Acme.
- [ ] `apps/specs/specs/tasks/` holds only `acm-*` plans; `mockups/` holds the new design.
