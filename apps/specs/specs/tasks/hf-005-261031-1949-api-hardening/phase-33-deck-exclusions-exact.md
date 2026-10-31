---
title: "HF-5.33 API: exact deck exclusions per candidate page (DIS-3) instead of the 5000-swipe window"
id: HF-5.33
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-33
branch: plan/hf-5
blocked_by: [HF-5.15, HF-5.16]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 33
started: "2026-10-31"
finished: "2026-10-31"
minutes: 3
---

# HF-5.33 API: exact deck exclusions per candidate page (DIS-3) instead of the 5000-swipe window

Plan: [HF-5](./plan)

## Goal

A member never sees a card they swiped (DIS-3: swipes are permanent), however many swipes they
have, and the deck still never loads a member's whole swipe history.

## Spec

DIS-3 (exclusions: any swipe, a block, a past match), DIS-50 (a rewound swipe is deleted), ENG-567
(batch reads, one call per page).

## Files owned

- Modify: `apps/api/module/discovery/port/port.go` (`ExclusionProvider`),
  `apps/api/module/discovery/biz/exclusions.go` and its callers in `module/discovery/biz/`,
  `apps/api/module/swipes/biz/deck.go`, `apps/api/module/swipes/storage/swipes.go`,
  `apps/api/module/swipes/model/constants.go` (`DeckExcludeCap` goes), the matches deck exclusion
  (`module/matches/biz` / `storage` deck files), `internal/app/adapters_discovery.go` if the adapter
  shape changes.

## Steps

1. Today (HF-5.16): `swipes/storage/swipes.go:80-85` `Swiped` returns only the 5000 most recent
   targets (`model.DeckExcludeCap`), so a member with more swipes sees old cards again: a DIS-3
   violation.
2. Change `ExclusionProvider` from `ExcludedUserIDs(ctx, viewerID)` (a whole set) to a batch
   filter over the candidate page: `ExcludedAmong(ctx, viewerID, candidateIDs) (map[string]bool,
   error)`. swipes answers with `WHERE swiper_id = ? AND target_id IN ?` (index
   `swipes(swiper_id, target_id)` exists), matches with its pair lookup over the page.
3. Discovery applies it to each bounded candidate page before ranking (HF-5.15 scans in pages), and
   keeps scanning until the deck is full or candidates run out; Top Picks the same.
4. Delete `DeckExcludeCap` and the window.

## Acceptance

- [ ] No exclusion read loads a member's full swipe or match history; each is one query per page.
- [ ] Contract unchanged.

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Exclusions now run in `candidateReader.keep` (every scanned/by-id page, one `ExcludedAmong` call per provider); `CandidateQuery.Exclude` keeps only the bounded served ids and Top Picks likers. matches reuses `WithPartners`; `Partners` store method stays for likes-you.
- After `git merge plan/hf-5`, `go build` fails in `module/photos/biz/swipes_reads.go` (`undefined: Service`): the plan branch itself, not this phase (HF-5.34 covers it). `pnpm gates:api` passed before the merge.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-33)
- 2026-10-31 in-progress → done (task/hf-5-33) in 3m: ExclusionProvider.ExcludedAmong per candidate page (swipes IN query, matches WithPartners), applied in candidateReader.keep and Top Picks; DeckExcludeCap deleted
