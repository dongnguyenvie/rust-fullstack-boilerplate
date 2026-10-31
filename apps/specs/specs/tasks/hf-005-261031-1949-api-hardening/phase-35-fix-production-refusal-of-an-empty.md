---
title: "HF-5.35 Fix: Production refusal of an empty SMTP_HOST"
id: HF-5.35
kind: phase
plan: HF-5
status: in-progress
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
started_at: "2026-10-31T16:22:06.541Z"
---

# HF-5.35 Fix: Production refusal of an empty SMTP_HOST

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: apps/api/internal/config/config_test.go › TestProductionRefusesStubsAndTheLogMailer/SMTP_HOST=
- Expected: APP_ENV=production with SMTP_HOST= fails Load with 'SMTP_HOST is required in production'
- Actual: Production boots with an empty SMTP_HOST: caarlos0/env applies envDefault "localhost" to an empty value, so SMTP_HOST= never selects the log mailer and the ENG-576 refusal (internal/config/production.go) never fires; production silently mails to localhost:1025. Make an empty SMTP_HOST reach the config (e.g. drop the envDefault and default it only outside production, or check os.LookupEnv) so production refuses it and dev keeps the log mailer / Mailpit default as ENG-576 and .env.example describe.: Load succeeds with SMTPHost=localhost

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-5.29.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:api`); HF-5.29 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-35)
