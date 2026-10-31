---
title: "BP-1.27 Web: Members and Gallery in the app nav"
id: BP-1.27
kind: phase
plan: BP-1
status: done
area: web
model: haiku
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-27
blocked_by: [BP-1.15, BP-1.16]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 27
started: "2026-11-01"
finished: "2026-11-01"
minutes: 1
---

# BP-1.27 Web: Members and Gallery in the app nav

Plan: [BP-1](./plan)

## Goal

The web app nav (`APP_NAV`, rail and tab bar) lists Home, Members, Chats, Gallery, Settings, so both demos are reachable without the home page links.

## Spec

`web-shell.md` nav rules.

## Files owned

- Modify: `apps/web/app/core/navigation/routes.ts` (`APP_NAV` only), `apps/web/app/core/navigation/nav-icons.ts`, `apps/web/i18n/locales/{en,vi}.json` (`nav.app.members`, `nav.app.gallery` only); `shell/app-rail.vue` / `shell/app-tab-bar.vue` only if they hard-code entries.

## Steps

1. Merge `origin/plan/bp-1`. Add `{ labelKey: 'nav.app.members', to: ROUTES.app.members, icon: 'Users' }` after Home and `{ labelKey: 'nav.app.gallery', to: ROUTES.app.gallery, icon: 'Images' }` after Chats (use the real ROUTES keys; register the icons in `nav-icons.ts`).
2. Labels EN "Members" / "Gallery", VI "Thành viên" / "Thư viện ảnh".

Always: commit on `task/bp-1-27` (`web: <what>`, last line `BP-1.27`), merge `origin/plan/bp-1` before the final gate, push `task/bp-1-27` to origin. No tests.

## Acceptance

- [ ] Five entries in `APP_NAV`; icons resolve.

## Gates

- [ ] `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`; `pnpm --filter web check-types` (errors only in BP-1.17 admin paths are expected).

## Notes

- Shipped: `APP_NAV` is Home, Members, Chats, Gallery, Settings (`nav.app.members` "Members" / "Thành viên", `nav.app.gallery` "Gallery" / "Thư viện ảnh"); `APP_NAV_ICONS` registers `Users` and `Images`. `app-rail.vue` and `app-tab-bar.vue` iterate `APP_NAV` with no hard-coded entries, so they are unchanged.
- Gates (web, after merging `plan/bp-1` at 6af0873f): `check-types` 0 errors; `check:deps`, `check:errors`, `lint:names`, `format:check` pass; `check:i18n` web half passes (1124 keys, en/vi parity), but the mobile half fails in `apps/mobile/src/features/chat/screens/conversation-screen.tsx` (lines 81, 147, 158: `calls` error namespace, `calls.start`, `profileCard.recentlyActive` unknown). That file is not owned by BP-1.27, so it is not fixed here; it needs the mobile chats phase (BP-1.19) or a mobile fix.
- Tests needed: none for this ticket (nav entries only). BP-1.23 smoke can cover the nav links.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 1m: Web app nav now lists Home, Members, Chats, Gallery, Settings (APP_NAV, icons Users and Images, EN/VI labels). Web gates pass except check:i18n's mobile half (apps/mobile conversation-screen calls keys, not owned here).
