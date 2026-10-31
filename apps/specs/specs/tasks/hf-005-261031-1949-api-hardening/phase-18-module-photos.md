---
title: HF-5.18 API module photos to the convention
id: HF-5.18
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-18
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 18
started: "2026-10-31"
finished: "2026-10-31"
minutes: 10
---

# HF-5.18 API module photos to the convention

Plan: [HF-5](./plan)

## Goal

The photos module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/photos/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - `BlurPreview` (used by matches likes-you) gets a batch form if HF-5.9 did not add it.
   - Shape and wire types per D8.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.6: photos Locked(fn func(tx Store)) is still a store bound to its transaction (D2 / ENG-489 gap): move it to InTx(ctx) on dbtx and publish photoUploaded / videoUploaded inside that transaction. (from HF-5.6)
- From HF-5.9: module/photos/{biz,port}/matches_reads.go added BlurPreviews (batch) with a blurOf helper; make BlurPreview (likes_blur.go) call blurOf instead of its own copy. (from HF-5.9)
- From HF-5.15: module/photos/discovery_reads.go type-asserts the photos biz.Store; replace it with a Module.store field (as the convention keeps it). (from HF-5.15)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-18)
- 2026-10-31 in-progress → done (task/hf-5-18) in 10m: photos on the convention: Providers + provide(), use-case structs with Store per use case, routes.go/schemas.go + one file per operation, InTx/Lock on dbtx with photoUploaded/videoUploaded published inside the transaction, blurrer shared by BlurPreview/BlurPreviews, Module.store replaces the type assertions, adapters_photos.go (photosObjects), contract diff empty, gates:api green. Deviation: Photo/ProfileVideo/LikePreview/AdminPhoto keep json tags in biz (HF-5.14 twin pattern not applied) because internal/app/wiring.go (not owned) names photosbiz.Photo. photos had no tabledebt file. wiring.go photosFiles/onboarding/safetyMembers stay for HF-5.27.
