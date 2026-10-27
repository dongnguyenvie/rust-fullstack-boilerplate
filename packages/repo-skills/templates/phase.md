---
title: {{fullTitle}}
id: {{id}}
kind: phase
plan: {{plan}}
status: todo
area: {{area}}
model: {{model}}
brainstorm: {{brainstorm}}
priority: {{priority}}
owner: {{owner}}
branch:
blocked_by: {{blockedBy}}
specs: {{specs}}
created: {{created}}
updated: {{created}}
order: {{order}}
---

# {{id}} {{title}}

Plan: [{{plan}}](./plan)

## Goal

<!-- One or two sentences: the state of the repo when this phase is done. -->

## Spec

<!-- Rule IDs this phase implements or adds. Code cites them. -->

## Brainstorm

<!-- Only when `brainstorm: yes`: before any code, 2–3 options with trade-offs, the one chosen and
     why. Delete this section when `brainstorm: no`. -->

## Files owned

Only these files change in this phase. Shared wiring (shared packages, module registries, root
config) stays minimal and additive.

- Create:
- Modify:

## Steps

1. <!-- generator commands first where one covers it, then hand edits -->

## Acceptance

- [ ] <!-- checkable result -->

## Gates

- [ ] <!-- fast checks only (format, lint, typecheck, structure); tests run in the plan's test phase -->

## Notes

## Log
