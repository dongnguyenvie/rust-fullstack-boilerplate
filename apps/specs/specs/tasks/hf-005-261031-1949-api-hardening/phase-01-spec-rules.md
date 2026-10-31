---
title: "HF-5.1 Spec: transactions, runtime, Redis and deploy modes, outbox, realtime close, security, module convention"
id: HF-5.1
kind: phase
plan: HF-5
status: done
area: spec
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-1
branch: plan/hf-5
blocked_by: []
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 1
started: "2026-10-31"
finished: "2026-10-31"
minutes: 9
---

# HF-5.1 Spec: transactions, runtime, Redis and deploy modes, outbox, realtime close, security, module convention

Plan: [HF-5](./plan)

## Goal

`engineering.md` (and the product rules it touches) describes every behaviour this plan builds, so
each code phase implements and cites a rule. No code changes.

## Spec

Edits ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-474,
ENG-480, ENG-481, ENG-484, ENG-486, ENG-488, ENG-512, ENG-517, ENG-567, ENG-569, ENG-571, ENG-73,
ENG-74, ENG-76; adds new IDs (next free of each section, `_index.md` *Spec conventions*).

## Files owned

- Modify: `apps/specs/specs/heart-flint/engineering.md`; product files only where a rule below
  lives there (the member token check, admin sign-in lockout and TOTP, uploads, store billing:
  find them with `grep -rn` in `apps/specs/specs/heart-flint/`).

## Steps

Read the plan's *Design* and *Decisions* D2..D8 first; write them as rules, citing IDs, no code.

1. *API structure*: a new rule **Transactions** (D2) and the check it adds to ENG-480; ENG-571
   (constructor and the boot check of D7, replacing "a missing dependency is a compile error");
   ENG-480 adds the table-ownership check (each module touches only the tables its own `model`
   maps; a temporary `tools/checkstructure/table_debt/<module>.txt` per module exists until HF-5.27, after which the
   rule is "no allowlist" again); ENG-567 cites that check.
2. ENG-569 / ENG-488 / ENG-103 / ENG-486: the `redis` drivers, `REDIS_URL`, deploy modes D3,
   schedules once per tick across processes in the driver (D4), `--worker=false` refused on the
   memory queue.
3. ENG-91 / ENG-474 / ENG-102 / ENG-484: domain events through `component/events` and the outbox
   (D5): listener jobs `<lane>.on-<topic-kebab>`, id `<lane>:on:<eventId>`, at least once,
   idempotent listeners; pub/sub for realtime only.
4. New rule **HTTP runtime** under *API runtime conventions*: server `ReadTimeout`,
   `WriteTimeout` (not on `/v1/realtime`), `IdleTimeout`; a request deadline
   `REQUEST_TIMEOUT_MS` (default 15000, realtime and webhooks excluded); Postgres
   `statement_timeout` `DB_STATEMENT_TIMEOUT_MS`; pool `DB_MAX_OPEN_CONNS` (20),
   `DB_MAX_IDLE_CONNS`, `DB_CONN_MAX_LIFETIME_S`; `/readyz` (DB and cache ping, 503 from SIGTERM
   until exit) beside the `/healthz` liveness (ENG-271 exception list); shutdown in steps with
   their own budget; the queue drains and logs what it drops; no goroutine started by a request
   (the last-active touch becomes a throttled write in the request or a job).
5. ENG-36 / ENG-37: close codes D6, per-member socket cap, typing throttle
   (`REALTIME_TYPING_MIN_INTERVAL_MS`), the hub closes a member's sockets on `auth` sign-out and
   session revocation and on a ban or suspension.
6. Security rules (in the product file that owns each, or *API configuration*): production refuses
   the sample JWT key (fingerprint), `*_PROVIDER=stub` for screening and face verification, and the
   log mailer (`SMTP_HOST` empty); `TRUST_PROXY_HOPS` default 0 (ENG-81); the member token check
   refuses `BANNED` and `SUSPENDED`; admin failed attempts count atomically; a TOTP step is
   accepted once; an OTP challenge has a kind (email / phone) checked on verify; JWKS refetch at
   most once a minute; Facebook emails are never auto-linked; public uploads only for profile
   photos; App Store sandbox transactions grant nothing in production unless
   `APP_STORE_ACCEPT_SANDBOX=true`; `/docs` and `/openapi` off in production unless
   `PUBLIC_API_DOCS=true`; TOTP secrets 160 bits.
7. *API module conventions*: ENG-350 / ENG-355 / ENG-352 the D8 shape and the `common/httpx` /
   `dbtx.First` helpers; ENG-512 / ENG-517 the generator writes that shape and `matches` is the
   template source.
8. `pnpm lint:spec` (0 duplicates) and `pnpm check:docs`.

## Acceptance

- [x] Every item above is one rule or a change of one, with its ID; no rule says the same twice.
- [x] Env var names follow ENG-76 and are listed in the rule that introduces them.

## Gates

- [x] `pnpm gates:spec`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- New IDs: ENG-489 *Transactions* (API structure, free slot of its block), ENG-575 *HTTP runtime*
  (API runtime conventions), ENG-576 *Production refusals* (API configuration). Changed: ENG-36,
  37, 58, 70, 73..76, 79, 81, 91, 102, 103, 271, 350, 352, 355, 470, 474, 480, 484, 486, 488, 512,
  517, 567, 569, 571, 572; ACC-13, 36, 82, 152, 172, 174; ADM-15; SUB-7.
- Choices the plan left open, now in the rules (a code phase that disagrees uses `pnpm task
  decide`): request deadline answers 503 `TEMPORARILY_UNAVAILABLE`; `DB_STATEMENT_TIMEOUT_MS`
  10000, `DB_MAX_IDLE_CONNS` 10, `DB_CONN_MAX_LIFETIME_S` 1800, `SHUTDOWN_DRAIN_MS` 5000, HTTP +
  hub up to 40 % of the remaining shutdown budget; server timeouts are fixed (header 5 s, read
  30 s, write `REQUEST_TIMEOUT_MS` + 5 s, idle 120 s), no env vars; `/readyz` pings with 1 s each;
  `REALTIME_TYPING_MIN_INTERVAL_MS` default 1000; the socket cap is per API instance; the close
  request of ENG-37 travels on `pubsub`.
- HF-5.4: `REDIS_URL` replaces `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB`,
  `REDIS_QUEUE_DB` (in `internal/config` and `.env.example`, read by no driver, so no ENG-77
  fallback); `REDIS_KEY_PREFIX` default `hf:`.
- HF-5.7: a Facebook email that matches an existing account answers `IDENTITY_IN_USE` (ACC-174;
  `users.email` is unique, so creating a second user is impossible). Mobile has copy for that code
  only in `features/settings/i18n`, the web in `errors`: the sign-in screens may show the unknown
  error copy; a client follow-up if the coordinator wants one. A wrong-kind OTP challenge answers
  `OTP_EXPIRED` (the unknown-challenge answer today); a suspended or banned member's token answers
  `UNAUTHENTICATED` (ACC-36).
- HF-5.8: the close codes go into the realtime operation's description (ENG-37); App Store
  sandbox in production answers `INVALID_PURCHASE` (SUB-7).
- ENG-75 said `NODE_ENV=production`; the API reads `APP_ENV` (falling back to `NODE_ENV`), so the
  rule now says so. ENG-404 and Acceptance 9 still say `NODE_ENV`, true through that fallback.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-1)
- 2026-10-31 in-progress → done (task/hf-5-1) in 9m: ENG-489 transactions, ENG-575 HTTP runtime, ENG-576 production refusals; Redis drivers, deploy modes, outbox, realtime close codes, constructor and module shape in existing ENG rules; security in ACC-13/36/82/152/174, ADM-15, SUB-7
