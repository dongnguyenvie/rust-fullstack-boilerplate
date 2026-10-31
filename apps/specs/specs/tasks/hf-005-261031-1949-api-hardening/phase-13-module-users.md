---
title: HF-5.13 API module users to the convention
id: HF-5.13
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-13
branch: plan/hf-5
blocked_by: [HF-5.12]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 13
started: "2026-10-31"
finished: "2026-10-31"
minutes: 15
---

# HF-5.13 API module users to the convention

Plan: [HF-5](./plan)

## Goal

The users module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/users/**`, `internal/app/export.go` (moves out); its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Read HF-5.12's table-owner decision first.
   - `users/storage/store.go` 657 lines: one file per table / interface.
   - `users/biz/admin_users.go:117-135` pulls `PaidUserIDs`, `FlaggedUserIDs`, `OpenReportedUserIDs`
     (`moderation/storage/admin_index.go:20,27`) as global lists into IN / NOT IN on every admin search:
     replace with a filter port the owners answer with an exists-subquery or a batch over the page's
     ids (new `*_reads.go` files in subscriptions and moderation, D9.4).
   - `internal/app/export.go:73` `ExportFiles` (118 lines, business rules in wiring): move into
     `users/biz` (data export, ACC rules), leaving an adapter in `internal/app/adapters_users.go`.
   - `internal/app/wiring.go:198` `States` calls `MemberByID` per id: a batch method in users' port.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- users' email-change / phone-link verify calls auth port VerifyOtp, which accepts either challenge kind (the pending change binds the id); when users moves to the convention, ask auth for the kind-checked verify (biz verifyOtp, ACC-152). (from HF-5.7)
- Outside "Files owned", for the coordinator: `internal/app/wiring.go` `moderationAccounts.States` now takes one `MembersByID` batch (new on users `port.Members`) instead of `MemberByID` per id; `internal/app/admin_index.go` is gone (its adapter is `usersAdminIndex` in `adapters_users.go`); new provider files `auth/{port,biz,storage}/users_reads.go` + `auth/users_reads.go` (identities, sessions, consents), `subscriptions/.../users_reads.go` (`PaidAmong`), `moderation/.../users_reads.go` (`FlaggedAmong`, `OpenReportedAmong`), `chats_reads.go` of HF-5.17 ported to the use-case style.
- For HF-5.23 / HF-5.25 / HF-5.27: nothing calls moderation's `FlaggedUserIDs`, `OpenReportedUserIDs` or subscriptions' `PaidUserIDs` / `PaidUsers()` any more; delete them with their module.
- Not done (auth's port, not owned here): the kind-checked OTP verify for the email-change / phone-link confirm (HF-5.7 note): users still calls `Accounts.VerifyOtp`, which accepts either challenge kind; ask HF-5.26 / a follow-up to add `VerifyEmailOtp` / `VerifyPhoneOtp` on `authport.Accounts` and switch `confirm_email_change.go` / `confirm_phone_change.go`.
- Behaviour notes: the admin member search now scans newest-first in batches and asks the owners per batch (a rare filter may read several batches); the data export JSON rows of matches / messages / swipes / blocks / reports list their keys alphabetically (the first-name field is added to the row in `biz/member_files.go`). Metrics: DAU per platform asks auth for sessions excluding the demo ids, sign-ups per platform ask auth for the first-session platform of the day's ids. The users `Identities` provider is `authport.UsersReads`; the identity unlink / email / phone change run in a users `InTx` with auth's advisory lock, joining the same dbtx.
- Contract: `pnpm --filter api openapi` before and after are identical (D9.1).

## Log

- 2026-10-31 todo → in-progress (task/hf-5-13)
- 2026-10-31 in-progress → done (task/hf-5-13) in 15m: users module to the convention: use-case structs, Providers + provide, routes/schemas/one file per operation, per-table storage, identities/sessions/consents through auth UsersReads, admin search by batch (subscriptions/moderation reads), data export rules in biz, States batch; debt file deleted, contract identical
