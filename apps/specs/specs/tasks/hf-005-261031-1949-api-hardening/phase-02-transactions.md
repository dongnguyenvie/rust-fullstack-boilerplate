---
title: "HF-5.2 API: one transaction key (common/dbtx) in every store, after-commit without cancel, gate"
id: HF-5.2
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-2
branch: plan/hf-5
blocked_by: [HF-5.1]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 2
started: "2026-10-31"
started_at: "2026-10-31T13:07:14.730Z"
---

# HF-5.2 API: one transaction key (common/dbtx) in every store, after-commit without cancel, gate

Plan: [HF-5](./plan)

## Goal

Every store reads its connection from the context (`dbtx.Conn`) and opens transactions with
`dbtx.Run`, so nothing inside a transaction takes a second pool connection; the pool freeze, the
non-atomic sanction and the audit row outside the promo transaction are gone, and
`check:structure` keeps it so.

## Spec

The *Transactions* rule HF-5.1 added; ENG-480; D2.

## Files owned

- Modify: `common/dbtx/dbtx.go` (add `AfterCommit` with `context.WithoutCancel`, `First[T]`);
  every `module/*/storage/*.go` that builds a query from a `*gorm.DB` field or has `Tx(fn
  func(Store))` (at least safety, moderation, swipes, matches, subscriptions, discovery, users,
  photos, chats; find them with `grep -rn "WithContext(ctx)\|\.Transaction(" module/*/storage`);
  the biz callers of those `Tx` methods; `module/discovery/port/port.go` (delete `WithTx` /
  `TxFrom`); `component/audit/postgres/postgres.go` if needed; `tools/checkstructure/main.go`.

## Steps

1. Findings to fix (from the review):
   - `module/safety/storage/gorm.go:25` `q(ctx)` ignores the transaction: `BlockedAmong` inside the
     swipe transaction (`swipes/storage/store.go:94-101` → `matches/biz/matches.go:55`) takes a
     second connection; 50+ concurrent matches freeze the pool of 20.
   - `module/moderation/biz/actions.go:150` `Accounts.SetStatus(ctx, …)` inside `Store.Tx` runs on
     another connection (the tx lives in the `tx Store` object, not ctx): the ban commits without
     its action row when the action commit fails.
   - `module/subscriptions/storage/store.go:28-33` carries the tx under `discoveryport.WithTx`, but
     `component/audit/postgres/postgres.go:90` reads `dbtx`: the promo-code audit
     (`subscriptions/biz/promo_codes.go:156-173`) commits on its own connection.
   - `swipes/biz/swipe.go:129` → `matches/biz/matches.go:103`: the after-commit announce fails with
     `context canceled` when the client leaves; run after-commit work on `context.WithoutCancel`.
2. Replace every `Tx(ctx, func(tx Store) error)` with `InTx(ctx, func(ctx context.Context) error)`
   on `dbtx.Run`; every query starts from `dbtx.Conn(ctx, s.db)`. Delete `discoveryport.WithTx` /
   `TxFrom` and their uses.
3. `tools/checkstructure`: fail on `.WithContext(` or `.Transaction(` called on a struct's
   `*gorm.DB` field in `module/*/storage` (use `go/ast`, no allowlist), with a message naming
   `dbtx.Conn` / `dbtx.Run`.
4. Keep the advisory locks (`pg_advisory_xact_lock`) inside the same transaction.

## Acceptance

- [ ] `grep -rn "TxFrom\|WithTx" apps/api` finds only `common/dbtx`.
- [ ] `check:structure` fails on a planted `s.db.WithContext(ctx)` in a storage file (try it, revert).
- [ ] The sanction, promo audit and match announce paths read as one transaction / WithoutCancel.

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-2)
