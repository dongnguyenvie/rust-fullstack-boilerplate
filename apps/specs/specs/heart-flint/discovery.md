---
title: Discovery
description: The card deck — who is eligible, two-way filters, exclusions, ordering, paging, auto-widen, the free like limit, super likes and rewind.
order: 13
depends_on: ['heart-flint/_index', 'heart-flint/profile']
---

# Discovery

Modules: `discovery` (deck query, auto-widen) and `swipes` (like, pass, super
like, limits, rewind). Principles: [P2, P3, P5, P6, P7](/specs/heart-flint/_index).

## Who can swipe

- **DIS-1** Only a member with status `active` and a stored location can request
  a deck or swipe. `onboarding` → `ONBOARDING_REQUIRED`; `paused` → empty deck
  with `paused: true` ([PRO-61](/specs/heart-flint/profile)).

## Deck query

- **DIS-2** A member C is a **candidate** for viewer V only if all hold:
  - C's status is `active` (not `onboarding`, `paused`, `hidden`, `suspended`,
    `banned`, `deleted`);
  - C has ≥ 1 approved photo and ≥ 2 non-rejected photos
    ([PRO-26, PRO-27](/specs/heart-flint/profile));
  - C has a stored location and `last_active_at` within the last 30 days.
- **DIS-3** Exclusions — C is never in V's deck if:
  - C = V;
  - V has a swipe on C of any type (passes, likes and super likes are permanent;
    only a rewound swipe is deleted, DIS-50);
  - V and C are a blocked pair, in either direction (P2.1);
  - V and C have, or ever had, a match (P5.5).
- **DIS-4** Two-way filters (P6.1). Let `d` = great-circle distance between V's and
  C's stored locations in km. C is shown only if:
  - `d ≤ V.maxDistanceKm` **and** `d ≤ C.maxDistanceKm`;
  - `V.ageMin ≤ age(C) ≤ V.ageMax` **and** `C.ageMin ≤ age(V) ≤ C.ageMax`
    (`ageMax = 80` means no upper bound);
  - `C.gender ∈ V.interestedIn` **and** `V.gender ∈ C.interestedIn`.
- **DIS-5** All of DIS-2–DIS-4 are applied in the database query before ordering
  and paging (P2.5), never filtered client-side.

## Ordering and paging

- **DIS-10** Order of candidates:
  1. members who super liked V (and V has not swiped them), newest super like first;
  2. everyone else, grouped by `last_active_at`: within 24 h, then within 7 days,
     then within 30 days; inside a group by distance ascending, then by user id.
  Members who sent V a normal like get no boost (the order must not reveal likes).
- **DIS-11** The order is deterministic for the same data; the API caches nothing
  beyond the current request.
- **DIS-12** Page size 20. The client requests the next page when ≤ 5 unswiped
  cards remain, passing the ids of cards it still holds (`excludeIds`, ≤ 40) so
  they are not returned twice.
- **DIS-13** Card payload: `userId`, `firstName`, `age`, `distanceKm` (whole km,
  rounded up, minimum 1), approved photos in position order, `bio`, `interests`,
  `jobTitle`, `company`, `school`, `heightCm`, `lookingFor`, `gender` (only if
  `showGender`), `superLikedYou` (boolean). Never included: birthday, email,
  coordinates, `last_active_at`, whether C liked V.
- **DIS-14** Opening a card's full profile (`profileCard(userId)`) returns the
  same shape and applies DIS-2, DIS-3 (except "already swiped") and the block
  rule; otherwise `NOT_FOUND` (P3.4).

## Auto-widen

- **DIS-20** When the query in DIS-2–DIS-4 returns 0 candidates and
  `V.widenWhenEmpty = true`, the API retries with V's own filters widened, in
  this order, stopping at the first step that returns ≥ 1 candidate:
  1. distance × 2 (max 160 km);
  2. additionally age range −5 / +5 (clamped to 18–80);
  3. additionally distance 160 km.
- **DIS-21** Widening is per request and never saved to V's settings. It never
  widens genders and never relaxes C's filters (P6.3).
- **DIS-22** A widened response carries `widened: { maxDistanceKm, ageMin, ageMax }`;
  the client shows "Showing people a bit outside your settings".
- **DIS-23** If still empty (or `widenWhenEmpty = false`): `cards: []`,
  `exhausted: true`; the client shows "You've seen everyone nearby" with a link to
  discovery settings.

## Swipes

- **DIS-25** `swipe(targetId, action)` with `action` ∈ `like`, `pass`,
  `super_like`. One swipe per ordered pair (unique `swiper_id, target_id`).
- **DIS-26** The target must be a candidate by DIS-2 and DIS-3 (or currently in
  V's likes-you list); otherwise `NOT_FOUND`.
- **DIS-27** Repeating a swipe on the same target returns the original result and
  consumes no allowance. A swipe cannot be changed except by rewind (DIS-50).
- **DIS-28** A `like` or `super_like` may create a match
  ([MAT-1](/specs/heart-flint/matching)); the response is
  `{ swipeId, match: Match | null }`.
- **DIS-29** A `pass` is never shown, counted or notified to the target (P3.3).

## Free like limit

- **DIS-30** A `free` member can send 50 likes per rolling 12 h. Passes are
  unlimited; super likes have their own allowance (DIS-40) and do not count here.
- **DIS-31** The 51st like inside the window → `LIKE_LIMIT_REACHED` with
  `resetsAt` = (time of the oldest like in the window) + 12 h. No swipe is stored.
- **DIS-32** The deck response and the viewer query expose `likesRemaining`
  (0–50, `null` for paid) and `likesResetAt` (`null` when `likesRemaining = 50`
  or paid). The client shows a countdown to `likesResetAt` when it is 0.
- **DIS-33** `plus` and `gold` members have unlimited likes, but every member is
  capped at 1,000 likes + super likes per rolling 24 h as an anti-bot limit →
  `RATE_LIMITED`.
- **DIS-34** A like that creates a match counts against the limit like any other.
- **DIS-35** Rewinding a like (DIS-50) gives that like back.

## Super likes

- **DIS-40** Allowance per day: `free` 1, `plus` 5, `gold` 5. Unused super likes do
  not carry over.
- **DIS-41** The day runs 00:00–24:00 in the member's stored time zone
  ([PRO-12](/specs/heart-flint/profile)). Exhausted → `SUPER_LIKE_LIMIT_REACHED`
  with `resetsAt` = next local midnight. The API exposes `superLikesRemaining`.
- **DIS-42** The target of a super like sees it before swiping: the sender is
  ordered first in their deck (DIS-10) with `superLikedYou: true`, and they get a
  push "Someone super liked you!" with no name or photo.
- **DIS-43** A super like on someone who already liked V creates the match
  immediately and still uses one super like.

## Rewind

- **DIS-50** Rewind undoes V's most recent swipe: the swipe row is deleted and the
  card comes back as the first card of V's deck.
- **DIS-51** Only `plus` and `gold` members can rewind → else
  `ENTITLEMENT_REQUIRED` (P7.3).
- **DIS-52** Only one level: after a rewind, the swipe before it cannot be
  rewound. A new swipe makes rewind available again for that new swipe.
- **DIS-53** A swipe that created a match cannot be rewound →
  `REWIND_NOT_ALLOWED`. Also refused if the target has since liked V back and a
  match exists.
- **DIS-54** Rewinding a like gives back one like (DIS-35); rewinding a super like
  gives back one super like for the current day. A push already sent for a
  super like is not recalled.
- **DIS-55** No limit on the number of rewinds per day for paid members.

## Error codes

| Code | Rule |
|---|---|
| `ONBOARDING_REQUIRED` | DIS-1 |
| `NOT_FOUND` | DIS-14, DIS-26 |
| `LIKE_LIMIT_REACHED` | DIS-31 |
| `RATE_LIMITED` | DIS-33 |
| `SUPER_LIKE_LIMIT_REACHED` | DIS-41 |
| `ENTITLEMENT_REQUIRED` | DIS-51 |
| `REWIND_NOT_ALLOWED` | DIS-53 |
