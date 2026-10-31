---
title: "HF-5.31 Mobile: sign-in copy for IDENTITY_IN_USE"
id: HF-5.31
kind: phase
plan: HF-5
status: done
area: mobile
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-31
branch: plan/hf-5
blocked_by: [HF-5.7]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 31
started: "2026-10-31"
finished: "2026-10-31"
minutes: 2
---

# HF-5.31 Mobile: sign-in copy for IDENTITY_IN_USE

Plan: [HF-5](./plan)

## Goal

A member whose Facebook email matches an existing account sees a clear message on the mobile sign-in
screen instead of the unknown-error copy.

## Spec

ACC-174 (HF-5.1): a Facebook email that matches an existing account answers `IDENTITY_IN_USE`;
HF-5.7 implemented it in the API.

## Files owned

- Modify: `apps/mobile/src/features/auth/i18n/en.ts`, `apps/mobile/src/features/auth/i18n/vi.ts`, the social sign-in error display in `apps/mobile/src/features/auth/` (where `OTP_EXPIRED` is mapped, e.g. `screens/sign-in-code-screen.tsx`, and the Apple / Google / Facebook sign-in buttons).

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

- [ ] `pnpm gates:mobile`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Step 2 needed no code change: the welcome screen's social sign-in error already goes through
  `errorMessage(t, 'auth', error)`, which resolves `auth.errors.<CODE>` before `errors.<CODE>`, so
  the new `auth.errors.IDENTITY_IN_USE` key is what the member sees. Only the two i18n files changed.
- `pnpm gates:mobile` passed in the worktree (typecheck, structure, unused, check:api, i18n, names,
  format). Node 24.22.1 on PATH; `pnpm generate` ran before the gates.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-31)
- 2026-10-31 in-progress → done (task/hf-5-31) in 2m: Added auth.errors.IDENTITY_IN_USE in EN and VI; the existing errorMessage path on the sign-in screens shows it; pnpm gates:mobile passed.
