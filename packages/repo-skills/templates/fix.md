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
fixes: {{fixes}}
specs: {{specs}}
created: {{created}}
updated: {{created}}
order: {{order}}
---

# {{id}} {{title}}

Plan: [{{plan}}](./plan) · found by [{{fixes}}]({{fixesLink}})

## Bug

- Failing test: {{test}}
- Expected: {{expected}}
- Actual: {{actual}}

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code. Do not edit the test to make it pass; if the test is wrong, say
   so in *Notes* and hand back to {{fixes}}.

## Gates

Fast checks only (format, lint, typecheck of the area). The full test run stays in {{fixes}},
which reruns the failing tests once every fix is done.

- [ ]

## Notes

## Log
