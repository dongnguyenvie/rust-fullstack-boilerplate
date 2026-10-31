---
title: "HF-4.7 Fix: Admin API gaps: no admin read of legal documents; adminUser detail sections are untyped in OpenAPI and miss onBanList, reports made by the member and per-photo screening"
id: HF-4.7
kind: phase
plan: HF-4
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-7
branch: plan/hf-2
blocked_by: []
fixes: HF-4.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 7
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.7 Fix: Admin API gaps: no admin read of legal documents; adminUser detail sections are untyped in OpenAPI and miss onBanList, reports made by the member and per-photo screening

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: admin legal read under /v1/admin (admin-appconfig tag); adminUser returns typed section schemas (one named component per section) with the fields the NestJS admin user detail had (REF adminUser), so Orval types them
- Actual: web admin reads the member legalDocument service and dropped those UI bits (HF-4.2 Notes)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-4.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-7)
- 2026-10-31 in-progress → done (task/hf-4-7): Admin legal read (adminLegalDocument), adminUser sections typed as named components (AdminUserDetail/AdminUserSections + each section type), new sections banList, photoScreenings, reports.made. Reports made carries otherUserId only (no first name).
