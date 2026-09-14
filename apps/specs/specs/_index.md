---
title: Spec hub
description: Single source of truth for the Heart Flint product spec — business rules that the API, web and mobile apps are built against.
order: 0
---

# Heart Flint — spec hub

Heart Flint is a Tinder-style dating app: members build a profile, swipe through
suitable people nearby, and only people who both swiped right can message each
other.

➡️ **[Heart Flint spec](/specs/heart-flint/_index)** — start here. Product in one
paragraph, glossary, the seven business-logic principles expanded into numbered
rules, and the API module map.

| Spec | Covers |
|---|---|
| [Accounts](/specs/heart-flint/accounts) | Email OTP, Google / Apple sign-in, consent, sessions, recovery, change email, delete account, admin accounts |
| [Profile](/specs/heart-flint/profile) | Onboarding, photos, profile fields, discovery settings, pause, text rules |
| [Discovery](/specs/heart-flint/discovery) | The card deck: filters, exclusions, ordering, auto-widen, like limits, super likes, rewind |
| [Matching](/specs/heart-flint/matching) | Match creation, "It's a match", match list, likes-you, unmatch |

How to use it: a feature has a spec here **before** it is built. If the spec is
wrong, fix the spec in the same commit as the code. Product scope and decisions
live in `SUMMARY.md` at the repo root; tickets live in Linear project
`heart-flint` (team `NOL`).
