---
title: "BP-1.27 Web: Members and Gallery in the app nav"
id: BP-1.27
kind: phase
plan: BP-1
status: todo
area: web
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.15, BP-1.16]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 27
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

## Log
