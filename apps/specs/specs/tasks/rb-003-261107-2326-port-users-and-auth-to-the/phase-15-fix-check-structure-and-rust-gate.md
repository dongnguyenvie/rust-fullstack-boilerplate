---
title: "RB-3.15 Fix: check_structure and rust gate scripts fail on Windows path separators"
id: RB-3.15
kind: phase
plan: RB-3
status: todo
area: infra
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-3.12
specs: [ACC-1, ACC-30, ACC-90, ACC-100, ENG-580, ENG-592]
created: 2026-11-08
updated: 2026-11-08
order: 15
---

# RB-3.15 Fix: check_structure and rust gate scripts fail on Windows path separators

Plan: [RB-3](./plan) · found by [RB-3.12](./phase-12-tests-c-close-rb-3-adapters)

## Bug

- Failing test: pnpm gates:rust on Windows (02 geekom)
- Expected: gates pass
- Actual: pnpm gates:rust fails on Windows at apps/rust-api/tools/check_structure/check-structure.mjs: it splits paths on '/' so every file under crates\ is flagged as breaking the snake_case rule ENG-595; make all repo check scripts under apps/rust-api/tools and scripts portable (normalise path separators with path.posix / replace backslashes) and list any *.sh gate that cannot run on Windows: check:structure flags all crates paths

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-3.12.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:infra`); RB-3.12 reruns the tests -->

## Notes

## Log
