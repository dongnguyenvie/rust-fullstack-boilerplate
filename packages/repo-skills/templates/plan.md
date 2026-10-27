---
title: {{fullTitle}}
id: {{id}}
kind: plan
priority: {{priority}}
owner: {{owner}}
specs: {{specs}}
created: {{created}}
order: {{order}}
---

# {{id}} {{title}}

## Overview

<!-- Two or three sentences: what changes for members or staff, and why now. -->

## Spec

<!-- The rules this plan implements, with links to the spec.
     Behaviour the spec does not describe yet is phase 1 (area: spec). -->

## Design

<!-- Modules, models, operations, screens; which generators run. When several designs are real,
     2–3 options with trade-offs and the one chosen. Link the architecture docs, do not repeat them. -->

## Phases

Each phase is one worker ticket. Implementation phases first, one `test` phase last, blocked by all
of them. Statuses live in the phase files; the board is `pnpm task list` or `/tasks` in
the spec hub.

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
<!-- phases:end -->

## Success criteria

- [ ] <!-- observable result, rule IDs it proves -->

## Out of scope

-

## Open questions

-
