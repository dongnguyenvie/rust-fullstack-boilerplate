---
title: "HF-5.32 API: kind-checked OTP verify for email change and phone link"
id: HF-5.32
kind: phase
plan: HF-5
status: done
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-32
branch: plan/hf-5
blocked_by: [HF-5.13]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 32
started: "2026-10-31"
finished: "2026-10-31"
minutes: 3
---

# HF-5.32 API: kind-checked OTP verify for email change and phone link

Plan: [HF-5](./plan)

## Goal

The email-change and phone-link confirmations accept only an OTP challenge of their own kind
(ACC-152), as member sign-in already does since HF-5.7.

## Spec

ACC-152 (HF-5.1): an OTP challenge has a kind (email / phone) checked on verify; a wrong-kind
challenge answers `OTP_EXPIRED`.

## Files owned

- Modify: `apps/api/module/auth/port/port.go` or the auth Accounts adapter `module/auth/accounts.go`
  (wherever `VerifyOtp` lives after HF-5.12), the auth biz verify use case,
  `apps/api/module/users/biz/confirm_email_change.go`, `apps/api/module/users/biz/confirm_phone_change.go`
  and the users interface that declares `VerifyOtp`.

## Steps

1. In auth, add `VerifyEmailOtp` and `VerifyPhoneOtp` to the Accounts adapter, each calling the
   kind-checked biz verify (the same one sign-in uses).
2. In users, declare the two methods in the consumer interface instead of `VerifyOtp` and call
   `VerifyEmailOtp` in `confirm_email_change.go`, `VerifyPhoneOtp` in `confirm_phone_change.go`.
3. Remove `VerifyOtp` from the adapter when nothing else calls it.

## Acceptance

- [ ] `grep -rn "VerifyOtp(" apps/api/module/users` finds no kind-less call; contract unchanged.

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-32)
- 2026-10-31 in-progress → done (task/hf-5-32) in 3m: auth exposes VerifyEmailOtp / VerifyPhoneOtp (kind-checked, ACC-152; wrong kind = OTP_EXPIRED); users confirm email/phone change call their own kind; VerifyOtp removed from port.Accounts and the users interface. Kept biz VerifyOtp.Run (kind-less) only because auth/biz/service_test.go (not owned) calls it: delete it when that harness moves to Email/Phone. Contract unchanged; gates:api passed after merging plan/hf-5.
