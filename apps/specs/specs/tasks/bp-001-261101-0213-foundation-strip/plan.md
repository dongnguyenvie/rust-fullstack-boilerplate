---
title: BP-1 Strip Heart Flint to the boilerplate foundation
id: BP-1
kind: plan
priority: P0
owner:
specs: []
mode: coordinated
planBranch: plan/bp-1
created: 2026-11-01
order: 1
---

# BP-1 Strip Heart Flint to the boilerplate foundation

## Overview

`master` stops being the Heart Flint dating app and becomes a generic Go + TypeScript boilerplate
named **Boilerplate** (kebab `go-ts-boilerplate`, task prefix `BP`). The full dating app is kept on
branch `feat/tinder-project` (from `master` 1486da79). The strip follows `docs/new-project.md` §2–§3
**in place** (no new repo, no history rewrite): it keeps the foundation (auth, users, admin, files,
appconfig, support, realtime, notifications, cache / pub/sub / queue / outbox) plus slim versions of
five borderline modules that stay as working **demo samples** for later forks.

## Spec

`docs/new-project.md` (§2 keep/remove table, §3 procedure, pitfalls 1–13) is the procedure every
phase follows. Rules: `apps/specs/specs/heart-flint/engineering.md` (renamed to
`apps/specs/specs/boilerplate/` by BP-1.1), notably ENG-400/401 (one baseline), ENG-561 (check:strip),
ENG-562 (withdrawn stubs), ENG-563 (baseline regenerated once), ENG-564 (layer order, client gates
red until web and mobile merge), ENG-574 (enums mirrored in `@repo/core`). New rules for the
conversation gate and the member directory are written by BP-1.3.

## Design

Owner decisions (2026-11-01), applied to the §2 tables:

| Module | Fate |
|---|---|
| `profiles`, `discovery`, `swipes`, `matches` | Removed (BP-1.4) |
| `chats` | **Kept, messages only**: text and photo messages, read receipts, typing, unsend, unread summary, realtime events. Out: calls / LiveKit, voice messages, GIFs, icebreakers, match open/close listeners, spam classifier. Conversations open through a consumer-declared port `ConversationGate` (`CanMessage(ctx, from, to)`), bound by default in `internal/app/adapters_chats.go` to "allowed unless either member blocked the other" (safety) — `POST /v1/conversations` opens or returns the 1-1 conversation (BP-1.5) |
| `moderation` | **Slim**: ban list, warn / suspend / ban / restore, appeals. Out: photo and video screening, selfie verification, components `screening`, `faceverify` (BP-1.6) |
| `subscriptions` | **Store plumbing only**: App Store / Google Play verification, store notifications, entitlements with one generic `PREMIUM` entitlement. Out: tiers' dating perks, promo codes, invites, referrals, consumables, balance ledger (BP-1.7) |
| `users` | Adapted per §2; onboarding is `name` only, sign-up still `ONBOARDING` → `ACTIVE` after name (pitfall 10). Adds a small **member directory** `GET /v1/members` (paged, active members except self and blocked) as the entry point of the chat / block / report demos (BP-1.8) |
| `photos` | **Member gallery**: upload (HEIC → JPEG, metadata strip), list, delete, reorder of a member's own photos, read others' gallery; blur copies and profile video out (BP-1.9) |
| `safety` | **Block and report** (with snapshots) and user flags; contact blocking and offensive-send confirmations out (BP-1.10) |
| `notifications`, `admin` | Adapted per §2 (BP-1.11, BP-1.12) |
| Sign-in | All methods stay: email OTP, phone OTP (Twilio / stub / email sandbox), Google, Apple, Facebook |

Clients keep the foundation and one or two **demo screens** per kept borderline module: home page /
tab (replaces discover), members list → open chat / block / report, chats list + conversation,
photo gallery, mobile store paywall; admin keeps the slim moderation queue (reports, appeals, ban
list). Order is by layer (ENG-564): rename → spec ∥ API core-out → API modules (parallel, disjoint
module folders) → API finalize (shared files: baseline, codes, `@repo/core`, registry, openapi) →
web ∥ mobile ∥ infra → docs → tests.

## Sizing

| Unit | Size | Phase |
|---|---|---|
| Rename (identity, containers, env, spec folder, protocol, storage prefix) + strip terms baseline | M | 1.1 |
| Spec: delete dating files, `_index.md`, engineering examples | M | 1.2 |
| Spec: withdraw cut rules in kept files, new gate / directory rules | M | 1.3 |
| API: delete 4 modules (~11.7k lines), wiring, no-op ports | L, wiring owner | 1.4 |
| API kept modules, one each: chats 6.5k, moderation 7.7k, subscriptions 4k, users 7.2k, photos 2.9k, safety 3.4k, notifications 4.3k, admin 3.9k | M each | 1.5–1.12 |
| API shared files: baseline, `codes.go`, `@repo/core`, registry, openapi, citations, kept tests | M | 1.13 |
| Web: core out + home, chats demo, photos + safety, admin | M, S, S, M | 1.14–1.17 |
| Mobile: core out + home + plugins, chats demo, photos + safety + paywall | M, S, M | 1.18–1.20 |
| Email, seeds, smoke, generator samples | S | 1.21 |
| Docs | M | 1.22 |
| Tests | L | 1.23 |

Waves: [1.1] → [1.2, 1.3, 1.4] → [1.5–1.12, up to 5 at once] → [1.13] → [1.14, 1.18, 1.21] →
[1.15, 1.16, 1.17, 1.19, 1.20] → [1.22] → [1.23].

## Decisions

- 2026-11-01: modules kept beyond the foundation: moderation (slim), chats (messages only),
  subscriptions (store plumbing), photos (gallery), safety (block + report). All sign-in methods stay.
- 2026-11-01: brand `Boilerplate`, kebab `go-ts-boilerplate`, prefix `BP`, spec folder
  `apps/specs/specs/boilerplate`, WebSocket subprotocol `app.realtime.v1`, mobile storage prefix `app.`,
  neutral palette and logo.
- 2026-11-01: in place on `master`; Heart Flint stays on `feat/tinder-project`. `hf-*` plans removed
  from this branch (history keeps them).
- 2026-11-01: `.github/workflows/api-image.yml` stays (manual `workflow_dispatch`, the owner triggers
  it); only its image name may change. No new workflows.
- 2026-11-01: implementation phases run fast gates only, no tests (owner rule); each lists "Tests
  needed" in its Notes; BP-1.23 runs them. Owner reviews and merges the final PR.
- Workers on remote machines push their phase branch `task/bp-1-N` to origin (the coordinator merges
  it `--no-ff` into `plan/bp-1`); they never push `plan/bp-1` or `master`.
- 2026-11-01 Photo rules: BP-1.3 creates apps/specs/specs/boilerplate/photos.md (prefix PHO) from the photo rules of the deleted profile.md (PRO-20..28, PHOTO_LIMITS, read with git show master:apps/specs/specs/heart-flint/profile.md), adapted to the member gallery, and writes the PRO-n -> PHO-m mapping in its Notes; BP-1.9 rewrites the PRO citations in module/photos to PHO.
- 2026-11-01 check:migrations stays red on plan/bp-1 for the in-place baseline edit (it diffs against origin/master); green after the PR merges. No tool exception. BP-1.13 owns all remaining apps/api strip hits except apps/api/cmd/seed (BP-1.21).

## Phases

<!-- Filled by `pnpm task phase`; one `test` phase last, blocked by all others. -->

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [BP-1.1](./phase-01-rename) | Rename to Boilerplate, product line, strip term list | infra | sonnet | no | — |
| [BP-1.2](./phase-02-spec-remove) | Spec: dating spec files out, index and engineering examples | spec | sonnet | no | BP-1.1 |
| [BP-1.3](./phase-03-spec-kept) | Spec: kept modules trimmed, conversation gate and member directory rules | spec | opus | no | BP-1.1 |
| [BP-1.4](./phase-04-api-core-out) | API: dating core out (profiles, discovery, swipes, matches) and wiring | api | opus | no | BP-1.1 |
| [BP-1.5](./phase-05-api-chats) | API: chats on a conversation gate, calls out | api | opus | no | BP-1.4 |
| [BP-1.6](./phase-06-api-moderation) | API: moderation slim | api | sonnet | no | BP-1.4 |
| [BP-1.7](./phase-07-api-subscriptions) | API: subscriptions store plumbing only | api | sonnet | no | BP-1.4 |
| [BP-1.8](./phase-08-api-users) | API: users adapted, member directory | api | sonnet | no | BP-1.4 |
| [BP-1.9](./phase-09-api-photos) | API: photos as a member gallery | api | sonnet | no | BP-1.4 |
| [BP-1.10](./phase-10-api-safety) | API: safety trimmed to block and report | api | sonnet | no | BP-1.4 |
| [BP-1.11](./phase-11-api-notifications) | API: notifications adapted | api | sonnet | no | BP-1.4 |
| [BP-1.12](./phase-12-api-admin) | API: admin adapted | api | sonnet | no | BP-1.4 |
| [BP-1.13](./phase-13-api-finalize) | API: new baseline, error codes, enums, registry, contract | api | opus | no | BP-1.5, BP-1.6, BP-1.7, BP-1.8, BP-1.9, BP-1.10, BP-1.11, BP-1.12 |
| [BP-1.14](./phase-14-web-core) | Web: dating out, home page, shell, generated tags | web | sonnet | no | BP-1.13 |
| [BP-1.15](./phase-15-web-chats) | Web: members and chats demo | web | sonnet | no | BP-1.14, BP-1.25 |
| [BP-1.16](./phase-16-web-photos-safety) | Web: photo gallery and block or report demo, subscriptions out | web | sonnet | no | BP-1.14 |
| [BP-1.17](./phase-17-web-admin) | Web: admin console trimmed | web | sonnet | no | BP-1.14 |
| [BP-1.18](./phase-18-mobile-core) | Mobile: dating out, home tab, onboarding and native plugins trimmed | mobile | sonnet | no | BP-1.13 |
| [BP-1.19](./phase-19-mobile-chats) | Mobile: members and chats demo, calls out | mobile | sonnet | no | BP-1.18, BP-1.25 |
| [BP-1.20](./phase-20-mobile-photos-safety-store) | Mobile: photo gallery, block or report, store paywall | mobile | sonnet | no | BP-1.18 |
| [BP-1.21](./phase-21-infra) | Email, seeds, e2e smoke, generator samples | infra | sonnet | no | BP-1.13 |
| [BP-1.22](./phase-22-docs) | Docs and agent guides | docs | sonnet | no | BP-1.2, BP-1.3, BP-1.15, BP-1.16, BP-1.17, BP-1.19, BP-1.20, BP-1.21, BP-1.24, BP-1.25, BP-1.26, BP-1.27, BP-1.28 |
| [BP-1.23](./phase-23-tests) | Tests: API unit tests and kept-module tests | test | sonnet | no | BP-1.30 |
| [BP-1.24](./phase-24-api-demo-out) | API: demo members out with the demo seed | api | sonnet | no | BP-1.13 |
| [BP-1.25](./phase-25-api-chats-photo) | API: chats member summary photo through photos | api | sonnet | no | BP-1.13 |
| [BP-1.26](./phase-26-mobile-theme) | Mobile: shared theme and UI dating leftovers | mobile | haiku | no | BP-1.18 |
| [BP-1.27](./phase-27-web-nav) | Web: Members and Gallery in the app nav | web | haiku | no | BP-1.15, BP-1.16 |
| [BP-1.28](./phase-28-mobile-gates) | Mobile: gates green on the merged plan | mobile | sonnet | no | BP-1.19, BP-1.20, BP-1.26 |
| [BP-1.29](./phase-29-gen-fix) | Generators: targets on kept modules, gen:check green | infra | sonnet | no | BP-1.21 |
| [BP-1.30](./phase-30-strip-sweep) | Spec drift, final strip sweep, new-project guide for the next fork | docs | sonnet | no | BP-1.22, BP-1.29 |
| [BP-1.31](./phase-31-mobile-tokens) | Mobile: like and pass colour tokens to neutral names | mobile | haiku | no | BP-1.30 |
| [BP-1.32](./phase-32-tests-api-http) | Tests: API HTTP tests on the test stack, single and cluster | test | sonnet | no | BP-1.30 |
| [BP-1.33](./phase-33-tests-web) | Tests: web unit placeholders and e2e smoke | test | sonnet | no | BP-1.30 |
| [BP-1.34](./phase-34-tests-mobile) | Tests: mobile unit placeholders, dev client rebuild and smoke | test | sonnet | no | BP-1.31 |
| [BP-1.35](./phase-35-tests-verify) | Tests: full verification and boot | test | sonnet | no | BP-1.23, BP-1.32, BP-1.33, BP-1.34 |
| [BP-1.36](./phase-36-tests-mobile-sim) | Tests: mobile dev client rebuild + simulator smoke | mobile | sonnet | no | BP-1.37, BP-1.38, BP-1.39 |
| [BP-1.37](./phase-37-fix-mobile-members-safe-area-and) | Fix: mobile Members safe area and header inset | mobile | sonnet | no | — |
| [BP-1.38](./phase-38-fix-mobile-empty-toast-on-sign) | Fix: mobile empty toast on sign-in | mobile | haiku | no | — |
| [BP-1.39](./phase-39-fix-mobile-empty-bottom-toast-on) | Fix: mobile: empty bottom toast on sign-in | mobile | haiku | no | — |
| [BP-1.40](./phase-40-tests-mobile-toast-verify) | Tests: verify sign-in toast gone on simulator | mobile | sonnet | no | — |
<!-- phases:end -->

## Success criteria

- [ ] `docs/new-project.md` §6 checklist passes for the kept set (`pnpm check:strip` clean).
- [ ] `ls apps/api/module` = admin, appconfig, auth, chats, files, moderation, notifications, photos,
      realtime, safety, subscriptions, support, users; one baseline migration.
- [ ] Full gates green: `pnpm typecheck:all`, `pnpm format:check`, `pnpm lint:spec`, `pnpm check:docs`,
      `pnpm task check`, `pnpm gen:check`; `pnpm verify`, `test:http`, `e2e:web` pass; API and worker boot.
- [ ] Demo flows work on web and mobile: sign in → home → members → chat / block / report → gallery.

## Out of scope

- A new product; new design system (neutral tokens only); store accounts, EAS project, OAuth clients.
- Fixing `pnpm gen api:component` for existing components and `IMPROVEMENTS.md` 42–49 (separate plans).

## Open questions

- None blocking. Product calls a worker meets: pick the simpler option, write it in the spec, list it in Notes.
