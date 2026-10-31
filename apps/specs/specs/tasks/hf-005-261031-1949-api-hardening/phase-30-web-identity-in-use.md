---
title: "HF-5.30 Web: sign-in copy for IDENTITY_IN_USE"
id: HF-5.30
kind: phase
plan: HF-5
status: done
area: web
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-30
branch: plan/hf-5
blocked_by: [HF-5.7]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 30
started: "2026-10-31"
finished: "2026-10-31"
minutes: 2
---

# HF-5.30 Web: sign-in copy for IDENTITY_IN_USE

Plan: [HF-5](./plan)

## Goal

A member whose Facebook email matches an existing account sees a clear message on the web sign-in
screen instead of the unknown-error copy.

## Spec

ACC-174 (HF-5.1): a Facebook email that matches an existing account answers `IDENTITY_IN_USE`;
HF-5.7 implemented it in the API.

## Files owned

- Modify: `apps/web/i18n/locales/en.json`, `apps/web/i18n/locales/vi.json`, the social sign-in error mapping (find it from `apps/web/app/features/auth/` where `OTP_EXPIRED` / the Apple, Google, Facebook sign-in errors are shown, e.g. `components/code-step.vue` and the social button component).

## Steps

1. Add the auth error key `IDENTITY_IN_USE` in EN: "This email already belongs to an account. Sign
   in with the method you used before, then link Facebook in Settings." and VI: "Email này đã thuộc
   về một tài khoản. Hãy đăng nhập bằng cách bạn đã dùng trước đó, rồi liên kết Facebook trong Cài
   đặt." (reuse the settings wording if it already exists).
2. Make the social sign-in error path show that key for `IDENTITY_IN_USE` the same way it shows the
   other auth error codes.

## Acceptance

- [ ] `IDENTITY_IN_USE` from social sign-in renders the new key in EN and VI; i18n parity check green.

## Gates

- [ ] `pnpm gates:web`. Before done: `git merge plan/hf-5`, run it again.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-30)
- 2026-10-31 in-progress → done (task/hf-5-30) in 2m: Added IDENTITY_IN_USE to auth.errors in EN and VI (the social buttons already render through useAuthFailureMessage, so no code change); web gates pass
