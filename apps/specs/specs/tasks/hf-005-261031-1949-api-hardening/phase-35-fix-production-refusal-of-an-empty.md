---
title: "HF-5.35 Fix: Production refusal of an empty SMTP_HOST"
id: HF-5.35
kind: phase
plan: HF-5
status: done
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-35
branch: plan/hf-5
blocked_by: []
fixes: HF-5.29
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 35
started: "2026-10-31"
finished: "2026-10-31"
minutes: 2
---

# HF-5.35 Fix: Production refusal of an empty SMTP_HOST

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: apps/api/internal/config/config_test.go › TestProductionRefusesStubsAndTheLogMailer/SMTP_HOST=
- Expected: APP_ENV=production with SMTP_HOST= fails Load with 'SMTP_HOST is required in production'
- Actual: Production boots with an empty SMTP_HOST: caarlos0/env applies envDefault "localhost" to an empty value, so SMTP_HOST= never selects the log mailer and the ENG-576 refusal (internal/config/production.go) never fires; production silently mails to localhost:1025. Make an empty SMTP_HOST reach the config (e.g. drop the envDefault and default it only outside production, or check os.LookupEnv) so production refuses it and dev keeps the log mailer / Mailpit default as ENG-576 and .env.example describe.: Load succeeds with SMTPHost=localhost

## Files owned

- Modify: apps/api/internal/config/config.go (SMTP_HOST has no envDefault; Load sets localhost only when SMTP_HOST is unset, via os.LookupEnv)

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-5.29.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [x] `pnpm gates:api` passes; `go test ./internal/config/` passes, including TestProductionRefusesStubsAndTheLogMailer (HF-5.29 reruns the tests)

## Notes

- The failing subtest was correct: SMTP_HOST= in production must be refused. The cause was the envDefault, which caarlos0/env applies to an empty value. Fixed in the implementation; the test is unchanged.
- Outside production an explicit `SMTP_HOST=` still selects the log mailer (ENG-576); an unset SMTP_HOST still defaults to localhost (Mailpit).

## Log

- 2026-10-31 todo → in-progress (task/hf-5-35)
- 2026-10-31 in-progress → done (task/hf-5-35) in 2m: Empty SMTP_HOST reaches the config: envDefault removed from SMTP_HOST, Load defaults it to localhost only when unset; production refuses an empty value again (ENG-576). Config tests and pnpm gates:api pass.
