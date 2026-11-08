---
title: "RB-7.5 Module chats B: read state, typing, viewing, unread summary, retention, export, admin counts"
id: RB-7.5
kind: phase
plan: RB-7
status: in-progress
area: rust
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-7-5
blocked_by: [RB-7.4]
specs: [CHA-27, CHA-93]
created: 2026-11-07
updated: "2026-11-08"
order: 5
started: "2026-11-08"
started_at: "2026-11-08T06:59:37.251Z"
---

# RB-7.5 Module chats B: read state, typing, viewing, unread summary, retention, export, admin counts

Plan: [RB-7](./plan)

## Goal

`markConversationRead`, `setTyping`, `setConversationViewing`, `unreadSummary` are served; `housekeeping.chats-retention` (cron `0 3 * * *`) runs as Go; the chats exporter and admin counts replace their no-op slots.

## Spec

CHA-1..127 (read, typing, viewing), CHA-27 / CHA-93 (retention); ENG-588.

## Files owned

- Create: `apps/rust-api/crates/modules/chats/src/app/{mark_conversation_read,set_typing,set_conversation_viewing,is_viewing,unread_summary,chats_retention,export,admin_counts}.rs`
- Create: `apps/rust-api/crates/modules/chats/src/http/{mark_conversation_read,set_typing,set_conversation_viewing,unread_summary}.rs`
- Create: `apps/rust-api/crates/modules/chats/src/infra/{chats_retention,export,admin_counts}.rs`
- Modify: `apps/rust-api/crates/modules/chats/src/{lib.rs,domain/jobs.rs}` (job)
- Modify: `apps/rust-api/crates/app/src/adapters/{users_exports,admin_metrics,admin_users}.rs` (replace TODO(RB-7.5))

## Go to mirror

- `apps/api/module/chats/biz/{mark_conversation_read,set_typing,set_conversation_viewing,is_viewing,unread_summary,chats_retention,export,admin_counts}.go`
- `apps/api/module/chats/storage/{chats_retention,export,admin_counts}.go`
- `apps/api/module/chats/transport/http/{mark_conversation_read,set_typing,set_conversation_viewing,unread_summary}.go`
- `apps/api/module/chats/model/{export,jobs}.go`

## Operations, tables, jobs, events

- Ops: `markConversationRead` POST /v1/conversations/{conversationId}/read, `setTyping` POST /v1/conversations/{conversationId}/typing, `setConversationViewing` PUT /v1/conversations/{conversationId}/viewing, `unreadSummary` GET /v1/conversations/unread-summary.
- Jobs: `housekeeping.chats-retention` (cron `0 3 * * *`; keep the Go name, not `chats.*`).

## Steps

1. Operations ×4; `pnpm gen rust:job chats chats-retention --cron "0 3 * * *"` then set the Go name `housekeeping.chats-retention`.
2. Viewing state (suppresses push) and typing throttles as Go, through `deps.cache` / realtime.
3. Exporter and admin counts behind the users / admin consumer traits.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-7` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The four operations equal Go; job name and retention windows listed in Notes.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-7` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- Shared one-line edits (RB-7.7 / RB-7.8 run beside this phase on other modules): none expected in chats.


## Log

- 2026-11-08 todo → in-progress (Nolan)
