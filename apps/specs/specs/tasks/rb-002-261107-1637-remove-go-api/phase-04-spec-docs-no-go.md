---
title: "RB-2.4 Spec and docs without Go: withdraw Go rules, rewrite guides"
id: RB-2.4
kind: phase
plan: RB-2
status: blocked
area: docs
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-2.3]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 4
---

# RB-2.4 Spec and docs without Go: withdraw Go rules, rewrite guides

Plan: [RB-2](./plan)

## Goal

The spec and docs have no Go: Go-only rules become withdrawn stubs (ENG-562), rules that still hold are rewritten for Rust; `docs/api-architecture.md` is removed (the Rust one stays), `CLAUDE.md`, `AGENTS.md`, `docs/codebase-summary.md`, `docs/workflow.md`, `docs/new-project.md`, `SUMMARY.md` say Rust only.

## Spec

RB-1.2 Rust rules; plan RB-2 *Spec*. Waits for the port plans (plan *Overview*).

## Files owned

- Modify: `apps/specs/specs/boilerplate/engineering.md`, the docs listed, `apps/*/CLAUDE.md`.

## Steps

1. Written in full when the port plans are done (`pnpm task set` / edit before dispatch): the coordinator re-reads the repo then, since paths and scripts will have moved.

## Acceptance

- [ ] The *Goal* holds.

## Gates

- [ ] `pnpm typecheck:all`, the gates of the areas touched, `pnpm format:check`.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
