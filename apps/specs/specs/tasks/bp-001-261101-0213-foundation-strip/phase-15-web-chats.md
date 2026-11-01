---
title: "BP-1.15 Web: members and chats demo"
id: BP-1.15
kind: phase
plan: BP-1
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-15
blocked_by: [BP-1.14, BP-1.25]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 15
started: "2026-11-01"
finished: "2026-11-01"
minutes: 3
---

# BP-1.15 Web: members and chats demo

Plan: [BP-1](./plan)

## Goal

Web members list and chats demo work on the new API.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Create/modify: `features/chat` (trim to messages: no calls, voice, GIFs, icebreakers), pages `app/chats`, new `features/members` + `pages/app/members` (list from `GET /v1/members`, button Message → `POST /v1/conversations`).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. `pnpm gen` for the new feature/page; keep realtime message/typing/read handlers.

Always: commit on `task/bp-1-15` as you go (`<area>: <what>`, last line `BP-1.15`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-15` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:web`, `pnpm check:strip apps/web` (for owned paths).

## Notes

- Outside "Files owned", needed to compile and render: `core/navigation/routes.ts` (`app.members`), `nuxt.config.ts` and `i18n/locales/{en,vi}.json` (generator output; `members.*` keys added, GIF / voice / icebreaker / confirm / new-match keys dropped).
- Left for the phase that owns them: a Members entry in `APP_NAV` / `nav-icons.ts` and a link on the home page (the chat empty state links to `/app/members`).
- `pnpm --filter web check-types` is still red only in files of other phases (photos, safety, admin, `views/app/safety`); no error remains in `features/chat`, `features/members`, `views/app/chats|members`. The CONFIRM_REQUIRED confirm dialog was dropped with the calls, GIFs and voice (the API has no such code).
- Tests needed: unit `use-conversation` (optimistic send, retry, unsend); unit `use-members` (paging); http `POST /v1/conversations` from Message; scenario members list → Message → chat opens.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 3m: Chat trimmed to text+photo messages (calls, voice, GIF, icebreakers, confirm removed) on the new API; members directory page with Message button
