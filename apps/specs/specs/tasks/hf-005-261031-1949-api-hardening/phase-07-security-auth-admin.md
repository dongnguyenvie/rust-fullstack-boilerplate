---
title: "HF-5.7 API: security of auth and admin sign-in"
id: HF-5.7
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-7
branch: plan/hf-5
blocked_by: [HF-5.2]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 7
started: "2026-10-31"
started_at: "2026-10-31T13:21:34.350Z"
---

# HF-5.7 API: security of auth and admin sign-in

Plan: [HF-5](./plan)

## Goal

Member and staff sign-in close the review's auth gaps: no sample key accepted, banned and suspended
members refused, lockout and TOTP race- and replay-safe, OTP challenges typed, JWKS refetch bounded.

## Spec

The security rules HF-5.1 wrote (member token check, admin sign-in, OTP, social sign-in).

## Files owned

- Modify: `apps/api/.env.example` (JWT block only), `internal/config/security.go` (create; sample key
  fingerprint refusal, one call from `validate()`), `module/auth/biz/validate_token.go`,
  `module/auth/biz/otp.go`, `module/auth/idp/jwks.go`, `module/auth/idp/verifier.go`,
  `module/auth/biz/sign_in.go`, `module/admin/biz/auth.go`, `module/admin/biz/token.go`,
  `module/admin/storage/*` (atomic counter, last TOTP step), a migration from `pnpm gen
  api:migration admin totp_last_step`.

## Steps

1. Findings (review):
   - H1 `.env.example:36-38` ships a working RSA key; `config.go:249-261` only checks non-empty;
     with it an attacker signs an admin challenge (`admin/biz/auth.go:444-464`) and enrols TOTP for
     an admin without one. Blank the key in `.env.example` with a generation command in the
     comment; refuse in production a key whose fingerprint equals the old sample.
   - M5 `validate_token.go:56` only refuses `DELETED`: refuse `BANNED` / `SUSPENDED`.
   - M3 `admin/biz/auth.go:475-496` read-then-write of `FailedAttempts`: one `UPDATE … SET
     failed_attempts = failed_attempts + 1 … RETURNING`.
   - M4 `admin/biz/token.go:41-50`: store the last accepted TOTP step, refuse it and earlier ones;
     L7 secret 160 bits (`token.go:30`) for new enrolments.
   - L1 `otp.go:48-51,141-186`: challenges carry their kind; verify checks it.
   - L2 `idp/verifier.go:107,142` / `sign_in.go:197`: Facebook emails never auto-link to an
     existing account.
   - L3 `idp/jwks.go:39-48`: unknown `kid` refetches at most once a minute.
2. Do not change the OpenAPI contract; new refusals use existing error codes or new codes added to
   `packages/core` `ErrorCode` and `codes.go` (`check:enums`).

## Acceptance

- [ ] Each finding above maps to a changed line; production boot with the old sample key fails with
      a message naming `JWT_PRIVATE_KEY`.

## Gates

- [ ] `pnpm gates:api` (and `pnpm gates:core` if `ErrorCode` changed). Before done: `git merge
      plan/hf-5`, run them again.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-7)
