---
title: Discovery
description: The card deck — who is eligible, two-way filters, exclusions, ordering, paging, auto-widen, the free like limit, super likes and rewind, Top Picks and themed Explore.
order: 13
depends_on: ['heart-flint/_index', 'heart-flint/profile']
prefixes: [DIS]
covers: 'Deck query, exclusions, ordering, auto-widen, swipes, like limit, super likes, rewind, recently active, hide age / distance, incognito, Boost, Passport, Top Picks, Explore'
---

# Discovery

Modules: `discovery` (deck query, auto-widen) and `swipes` (like, pass, super
like, limits, rewind). Principles: [P2, P3, P5, P6, P7](/specs/heart-flint/_index). Phase: 🟢 MVP.

## Who can swipe

| ID | Rule |
|---|---|
| DIS-1 | Only a member with status `active` and a stored location can request a deck or swipe. `onboarding` → `ONBOARDING_REQUIRED`; `paused` → empty deck with `paused: true` ([PRO-61](/specs/heart-flint/profile)). `swipe` and `rewind` by a paused member → `PROFILE_PAUSED`; no stored location → `LOCATION_REQUIRED` (as DIS-24). |

## Deck query

The deck is the `discoveryDeck` query. Block and match exclusions (DIS-3) come
from the swipes, matches and safety modules, which register a
`DiscoveryExclusionProvider`; until they do, nobody is excluded.

| ID | Rule |
|---|---|
| DIS-2 | A member C is a **candidate** for viewer V only if all hold:<br>• C's status is `active` (not `onboarding`, `paused`, `hidden`, `suspended`, `banned`, `deleted`);<br>• C has ≥ 2 approved photos ([PRO-26, PRO-27](/specs/heart-flint/profile));<br>• C has a stored location and `last_active_at` within the last 30 days. |
| DIS-3 | Exclusions — C is never in V's deck if:<br>• C = V;<br>• V has a swipe on C of any type (passes, likes and super likes are permanent; only a rewound swipe is deleted, DIS-50);<br>• V and C are a blocked pair, in either direction (P2.1);<br>• V and C have, or ever had, a match (P5.5). |
| DIS-4 | Two-way filters (P6.1). Let `d` = great-circle distance between V's and C's stored locations in km. C is shown only if:<br>• `d ≤ V.maxDistanceKm` **and** `d ≤ C.maxDistanceKm`;<br>• `V.ageMin ≤ age(C) ≤ V.ageMax` **and** `C.ageMin ≤ age(V) ≤ C.ageMax` (`ageMax = 80` means no upper bound);<br>• `C.gender ∈ V.interestedIn` **and** `V.gender ∈ C.interestedIn`. |
| DIS-5 | All of DIS-2–DIS-4 are applied in the database query before ordering and paging (P2.5), never filtered client-side. |

## Ordering and paging

| ID | Rule |
|---|---|
| DIS-10 | Order of candidates:<br>0. members who super liked V and whom V has not swiped, newest super like first (DIS-42);<br>1. a share (half, chosen per viewer and day) of the members who already liked V and whom V has not swiped: they jump to the front;<br>2. everyone else, including the rest of the likers, grouped by activity: within 24 h, then within 7 days, then within 30 days; inside a group by distance blurred with a per-viewer, per-day random jitter (distance × 0.8–1.2), then by user id. "Activity" is `users.last_active_at` (DIS-80), else the last location update. Running Boosts are placed right after group 0, capped per page (DIS-103). A like never fully decides the order, so the deck does not reveal who liked V. The liked and super-liked lists come from the swipes module's `DiscoveryExclusionProvider` (`likedViewerIds`, `superLikedViewerIds`), which also excludes everyone V swiped (DIS-3). |
| DIS-11 | The order is deterministic for the same viewer, day and data. The API keeps the ids it served to V in the cache for 30 minutes so a refetch does not repeat cards V has not swiped yet; nothing else is cached. A fetch without `after` (first page: app launch, refresh) clears that set first, so a relaunch never empties the deck; only pages fetched with a cursor skip served ids. |
| DIS-12 | `discoveryDeck(input: { first = 10, after })`; `first` ≤ 40. `after` is the opaque `pageInfo.endCursor` of the previous page; it remembers the widen step and the jitter day. The jitter day is the viewer's local date in their stored time zone (ENG-89). The client requests the next page when ≤ 3 unswiped cards remain. |
| DIS-13 | Card payload: `userId`, `firstName`, `age`, `distanceKm` (whole km, rounded up, minimum 1), approved photos in position order, `bio`, `interests`, `jobTitle`, `company`, `school`, `heightCm`, `lookingFor`, `gender` (only if `showGender`), `superLikedYou` (boolean). API schema `DeckCard` (the `PublicProfile` fields plus `superLikedYou`), and `recentlyActive` (DIS-81); |
`myCardPreview` (PRO-40) returns
  the same type with `distanceKm = 1` (`null` while `hideDistance` applies, DIS-86, or while passporting, DIS-114) and `superLikedYou = false`. Never included: birthday, email,
  coordinates, `last_active_at`, whether C liked V.
| ID | Rule |
|---|---|
| DIS-14 | Opening a card's full profile (`profileCard(userId)`) returns the same shape and applies DIS-2, DIS-3 (except "already swiped") and the block rule; otherwise `NOT_FOUND` (P3.4). |

## Auto-widen

| ID | Rule |
|---|---|
| DIS-20 | When fewer than `first` candidates remain and `V.widenWhenEmpty = true`, the API retries with V's own filters widened, stopping as soon as the page is full:<br>1. distance × 1.5, × 2, × 3, then 160 km, each clamped to 160 km;<br>2. at the cap, additionally age range −2 / +2 (clamped to 18–80; `80` stays open-ended). Cards found at an earlier step keep their place; the page is topped up. |
| DIS-21 | Widening is per request and never saved to V's settings. It never widens genders and never relaxes C's filters (P6.3). |
| DIS-22 | A page that needed widening carries `widened: { distance, age }` (booleans, `null` otherwise); the client shows "Showing people a bit outside your settings". |
| DIS-23 | If the page still holds fewer than `first` cards: `exhausted: true` and `pageInfo.hasNextPage: false`; the client shows "You've seen everyone nearby" with a link to discovery settings. |
| DIS-24 | A viewer without a stored location gets `LOCATION_REQUIRED`. |

## Swipes

| ID | Rule |
|---|---|
| DIS-25 | `swipe(input: { targetId, action })` (returns `SwipeOutput`) with `action` ∈ `like`, `pass`, `super_like`. One swipe per ordered pair (unique `swiper_id, target_id`). |
| DIS-26 | The target must be a candidate by DIS-2 and DIS-3 (or currently in V's likes-you list); otherwise `NOT_FOUND`. The 30-day activity rule of DIS-2 and the two-way filters (DIS-4) are not re-checked at swipe time, so a card the client already holds can always be swiped. |
| DIS-27 | Repeating a swipe on the same target with the same action returns the original result and consumes no allowance. A swipe cannot be changed except by rewind (DIS-50): a different action on a swiped target → `ALREADY_SWIPED` (with the stored `action`). |
| DIS-28 | A `like` or `super_like` may create a match ([MAT-1](/specs/heart-flint/matching)); the response is `{ swipe: { id, targetId, action, createdAt }, match: { matchId, createdAt } \| null, limits }` where `limits` is the `swipeLimits` shape (DIS-36). The matches module builds the "It's a match" payload (MAT-10) from `matchId`. |
| DIS-29 | A `pass` is never shown, counted or notified to the target (P3.3). |

## Free like limit

| ID | Rule |
|---|---|
| DIS-30 | A member whose tier has a like quota (only `FREE`, quota in SUB-2) can send that many likes per rolling 12 h. Passes do not count toward the free like limit; the anti-abuse swipe rate limit (SAF-24) still applies to them. Super likes have their own allowance (DIS-40) and do not count here. |
| DIS-31 | The 51st like inside the window → `LIKE_LIMIT_REACHED` with `resetsAt` = (time of the oldest like in the window) + 12 h. No swipe is stored. |
| DIS-32 | The deck response and the viewer query expose `likesRemaining` (0–50, `null` for paid) and `likesResetAt` (`null` when `likesRemaining = 50` or paid). The client shows a countdown to `likesResetAt` when it is 0. |
| DIS-33 | Tiers with the `UNLIMITED_LIKES` entitlement (SUB-2) have no like limit, but every member is capped at 1,000 likes + super likes per rolling 24 h as an anti-bot limit (`SWIPE_LIMITS.antiBotSendsPerDay`) → `RATE_LIMITED`. It sits next to the SAF-24 swipe rate limit, which counts every swipe including passes. Order on each swipe: SAF-24 first, then this cap, then the like or super-like allowance; the first one that refuses wins. Both caps return `RATE_LIMITED` with `resetsAt` (when the refusing window frees a slot), and the client shows the generic "slow down" message, not the like-limit countdown. |
| DIS-34 | A like that creates a match counts against the limit like any other. |
| DIS-35 | Rewinding a like (DIS-50) gives that like back. |
| DIS-36 | `swipeLimits` query: `likesRemaining` (`null` = unlimited), `likesResetAt`, `superLikesRemaining` (`null` = unlimited), `superLikesResetAt` (always the next local midnight), `canRewind` (has the entitlement and DIS-52 / DIS-53 allow the last swipe to be undone). |
| DIS-37 | Allowances are counted from the stored swipes, not from a separate counter: likes sent in a rolling window per member (recorded for every tier, so a lapsed plan falls back with the last 12 h already counted), super likes sent per local day, and the DIS-33 anti-bot count. A like or super like takes its allowance inside the member's swipe lock, in the same transaction that stores the swipe, so two concurrent swipes cannot both take the last allowance, and a failed insert takes nothing. A rewound swipe is deleted, so its allowance comes back (DIS-35, DIS-54). |
| DIS-38 | There is no allowance store outside the database, so there is no separate outage path: a like or super like that cannot be stored fails like any other failed write, with nothing stored and no allowance taken, and the client keeps the card. Reading `swipeLimits` never fails for allowance reasons. A pass needs no allowance and always works; its response `limits`, like a rewind's, are read from the stored swipes like any other. |

## Super likes

| ID | Rule |
|---|---|
| DIS-40 | Allowance per day: the tier's super-like quota (SUB-2). Unused super likes do not carry over; purchased ones are spent after it (SUB-44). |
| DIS-41 | The day runs 00:00–24:00 in the member's stored time zone ([PRO-12](/specs/heart-flint/profile)). Exhausted → `SUPER_LIKE_LIMIT_REACHED` with `resetsAt` = next local midnight. The API exposes `superLikesRemaining`. |
| DIS-42 | The target of a super like sees it before swiping: the sender is ordered first in their deck (DIS-10) with `superLikedYou: true`, and they get a push "Someone super liked you!" with no name or photo. |
| DIS-43 | A super like on someone who already liked V creates the match immediately and still uses one super like. |

## Rewind

| ID | Rule |
|---|---|
| DIS-50 | Rewind undoes V's most recent swipe: the swipe row is moved from `swipes` to `swipe_rewinds` (with `undone_at`), so the unique pair is free and the card can be swiped again. The response is `{ swipe, limits }` with the undone swipe; the client puts the card it still holds back on top of its deck. The next deck page includes the member again (no longer excluded by DIS-3). |
| DIS-51 | Only `plus` and `gold` members can rewind → else `ENTITLEMENT_REQUIRED` (P7.3). |
| DIS-52 | Only one level: after a rewind, the swipe before it cannot be rewound. A new swipe makes rewind available again for that new swipe. (Only a swipe newer than the latest `swipe_rewinds.undone_at` is rewindable.) |
| DIS-53 | A swipe that created a match cannot be rewound → `REWIND_NOT_ALLOWED`. Also refused if the target has since liked V back and a match exists. |
| DIS-54 | Rewinding a like gives back one like (DIS-35); rewinding a super like gives back one super like for the current day. A push already sent for a super like is not recalled. |
| DIS-55 | No limit on the number of rewinds per day for paid members. |

## Events

| ID | Rule |
|---|---|
| DIS-60 | After commit, `swipes` emits `swipes.liked` and `swipes.superLiked` (`swipeId`, `swiperId`, `targetId`, `action`, `matchId \| null`, `createdAt`) and `swipes.rewound` for an undone like or super like. Passes emit nothing (DIS-29). Notifications (DIS-42 push) and analytics listen. |

## Mobile deck

The Discover tab of `apps/mobile` (`app/(tabs)/discover/`, `src/features/discover/`).

| ID | Rule |
|---|---|
| DIS-70 | The top three cards are stacked; only the top one takes gestures. Drag right = like, left = pass, up = super like. A release past 28 % of the screen width (up: about 17 % of the height) or faster than 900 pt/s commits; anything less springs back. The card rotates with the drag (max 12°) and the LIKE / NOPE / SUPER LIKE stamp fades in with it. The cards behind grow as the top card leaves. Tapping the left or right third of the photo steps through photos (progress bars at the top); a card with `superLikedYou` shows a "Super liked you" badge. |
| DIS-71 | Buttons under the deck: rewind, pass, super like (with `superLikesRemaining` as a badge when limited), like. Each one flies the top card out the same way a gesture does. The info control on the card opens the full profile (DIS-14 shape from the deck card) with pass / super like / like at its bottom; acting from it closes the sheet and flies the card out. Each committed swipe gives a light haptic. |
| DIS-72 | Swipes are optimistic: the card leaves at once and `swipe` runs in the background. On failure the card comes back on top (sliding in from the side it left by) with a short message, except: `ALREADY_SWIPED` and `NOT_FOUND` leave it gone; `LIKE_LIMIT_REACHED` / `SUPER_LIKE_LIMIT_REACHED` open the limit sheet; `LOCATION_REQUIRED` shows the location state; `PROFILE_PAUSED` reloads the deck. `limits` from each response replace the local `swipeLimits`. |
| DIS-73 | With `likesRemaining = 0` (or `superLikesRemaining = 0`) a like (super like) is refused before the card leaves: it springs back and the limit sheet opens with a live countdown to `likesResetAt` (`superLikesResetAt`) and an upgrade placeholder (paywall in M5). When the countdown ends the sheet closes and `swipeLimits` is refetched. |
| DIS-74 | Rewind waits for swipes still in flight, then calls `rewind` and puts the undone card back on top from the cards the client still holds (else it reloads the deck). With `canRewind = false` a free member (limited likes) gets the rewind upgrade placeholder; a paid member is told there is nothing to rewind. |
| DIS-75 | The client asks for the next page when ≤ 3 cards remain (DIS-12) and drops cards it already holds. It prefetches the first photo of every card in a page and all photos of the top three. |
| DIS-76 | States: loading skeleton; "Showing people a bit outside your settings" while the last page had `widened`; "You've seen everyone nearby" with a link to discovery settings when the deck is empty and `exhausted` (DIS-23); a paused state with a link to the profile tab (PRO-61); `LOCATION_REQUIRED` asks for foreground location permission (or links to the OS settings once refused), saves it with `updateLocation` and reloads. Coming back to the tab reloads an exhausted, paused or failed deck and refetches `swipeLimits` otherwise. |
| DIS-77 | `swipe` → `match` calls the screen's `onMatch(match, card)`; until the matching screen exists it shows a short "It's a match" message. |

## Recently active

Phase: 🔵 Post-MVP (NOL-69). A green dot tells a member who has used the app lately,
without revealing when.

| ID | Rule |
|---|---|
| DIS-80 | `users.last_active_at` is the member's last activity. Every request authenticated with a member session sets it to now, at most once per 5 minutes per member (a cache key `last-active:<userId>` with a 5-minute TTL gates the write; with the cache down nothing is written). Staff requests never touch it. The deck's activity groups and 30-day rule (DIS-2, DIS-10) read this column, falling back to `location_updated_at` for members who have not been seen since it existed. |
| DIS-81 | `PublicProfile.recentlyActive: boolean` is `true` when C's `last_active_at` is within the last 24 hours, C shows their activity and the viewer shows theirs (DIS-82). The timestamp itself is never returned to another member, and nothing finer than this one boolean is exposed (no "active 2 h ago"). |
| DIS-82 | Opt-out: `showRecentlyActive` (profile field, default `true`, saved with `updateProfile` like `showGender`, returned by `myProfile`). Turning it off hides the member's dot from everyone and, in return, hides everyone's dot from them (it is reciprocal, so it cannot be used to watch others unseen). Activity is still tracked for deck ordering (DIS-10); only the display changes. |
| DIS-83 | Where it shows: the deck card (next to the name), the full profile (`profileCard`, `profile`), and the match list avatar (via `Match.other`). `myCardPreview` shows the member's own dot as others would see it (on unless opted out). The likes-you grid does not show it. |
| DIS-84 | Clients: a small green dot plus the label "Recently active" (EN / VI) on the card and full profile; on the match list only the dot on the avatar. The switch "Show when I'm recently active" sits under the `showGender` switch in Edit profile (mobile PRO-112, web) with the explanation that turning it off also hides others' status. |

## Hide age / distance

Phase: 🔵 Post-MVP (NOL-70). Paid. A member can keep their age and / or their distance off
their public profile. Matching never changes: the two-way filters (DIS-2) and
auto-widen still use the real birthday and location server-side.

| ID | Rule |
|---|---|
| DIS-85 | Profile flags `hideAge` and `hideDistance` (default `false`, saved with `updateProfile`, returned by `myProfile`). Turning either **on** needs the `HIDE_AGE_DISTANCE` entitlement (Plus and Gold, [SUB entitlements](/specs/heart-flint/subscriptions)); without it `updateProfile` fails with `ENTITLEMENT_REQUIRED` and nothing is saved. Turning one **off**, or re-sending the value already stored, is always allowed. `myProfile.canHideAgeDistance` tells clients whether the member holds the entitlement now. |
| DIS-86 | When a flag is on **and** the member still holds the entitlement, `PublicProfile.age` (for `hideAge`) or `PublicProfile.distanceKm` (for `hideDistance`) is `null` for every viewer, everywhere `PublicProfile` is returned (deck, `profileCard`, `profile`, matches, chats, likes-you, `myCardPreview`). Neither the birthday nor the coordinates are ever exposed in another way. |
| DIS-87 | When the plan lapses the flags stay stored but stop applying: age and distance show again at once (the entitlement read is the cached one of SUB-15, so within 5 minutes). Re-subscribing applies them again with no new save. |
| DIS-88 | Two-way filters (DIS-2: age range, max distance) and deck ordering keep using the real values; hiding never takes a member out of, or into, anyone's deck. |
| DIS-89 | Clients: two switches "Hide my age" and "Hide my distance" under the recently-active switch in Edit profile (mobile, web), labelled as a Plus feature. Not entitled: the switches show off and a tap opens the upsell (mobile → the `/paywall` modal, web → the "Get it in the app" dialog); a lapsed member whose flags are still stored sees them on with a note "Paused until you renew". Cards and full profiles simply omit a `null` age or distance (name alone, no distance line). |

## Incognito

Phase: 🔵 Post-MVP (NOL-71). Paid. An incognito member keeps swiping as usual, but only
people they have already liked can find them in Discover.

| ID | Rule |
|---|---|
| DIS-90 | Profile flag `incognito` (default `false`, saved with `updateProfile`, returned by `myProfile`). Turning it **on** needs the `INCOGNITO` entitlement (Plus and Gold, [SUB entitlements](/specs/heart-flint/subscriptions)); without it `updateProfile` fails with `ENTITLEMENT_REQUIRED` and nothing is saved. Turning it **off**, or re-sending the stored value, is always allowed. `myProfile.canGoIncognito` tells clients whether the member holds the entitlement now. |
| DIS-91 | Deck: while the flag is on **and** the member holds `INCOGNITO`, they appear in viewer V's deck only if they have a current like or super like on V (a rewound like no longer counts). Every other rule (DIS-2..5 filters, DIS-10 and DIS-42 ordering) still applies to them. Applied through a `DiscoveryExclusions` provider, so it never changes the deck query itself. |
| DIS-92 | Unaffected: the incognito member's own deck, likes they send, likes-you (they show in the likes-you list of everyone they liked), existing matches and chats, and `profile` / `profileCard` for people who can already reach them. |
| DIS-93 | When the plan lapses the flag stays stored but stops applying: the member is visible in Discover again at once (the cached entitlement read of SUB-15, so within 5 minutes). Re-subscribing applies it again with no new save. |
| DIS-94 | Clients: an "Incognito mode" switch with the explanation "Only people you like can see you in Discover" under the hide age / distance switches in Edit profile (mobile, web), labelled as a Plus feature. Not entitled: the switch shows off and a tap opens the upsell (mobile → `/paywall` with entry `incognito`, web → the "Get it in the app" dialog); a lapsed member whose flag is still stored sees it on with the note "Paused until you renew". |

## Boost

Phase: 🔵 Post-MVP (NOL-73). Paid. A member spends a Boost to be shown near the top of nearby
decks for 30 minutes, then sees how it went.

| ID | Rule |
|---|---|
| DIS-100 | Allowance: Plus and Gold get **1 Boost per calendar month** in the member's stored time zone ([PRO-12](/specs/heart-flint/profile)), resetting on the 1st at 00:00 local; Free gets 0. Plan Boosts do not carry over. The number lives in `TIER_QUOTAS[tier].BOOSTS` ([SUB-22](/specs/heart-flint/subscriptions)). One-off Boost packs are NOL-83 (⏳ Later); until then the only source is the plan. |
| DIS-101 | `activateBoost` starts a Boost that runs exactly **30 minutes** from the server time of the call. Refusals, checked in this order: `ONBOARDING_REQUIRED` (status `onboarding`), `PROFILE_PAUSED` (status `paused`), `BOOST_ACTIVE` (one is still running; only one at a time), `NO_BOOSTS_LEFT` (this month's allowance is used up, or the plan has none) with `resetsAt` (next allowance, `null` for Free). The check and the insert run in one transaction locked per member, so two taps never start two Boosts. |
| DIS-102 | Ledger: every activation is a `boosts` row (`user_id`, `source` = `PLAN`, `period` = the local month `YYYY-MM` it was spent in, `starts_at`, `ends_at`, `views`, `summary_seen_at`). Remaining = allowance − rows with `source = PLAN` in the current local month. A Boost already running when the plan lapses runs to its end. |
| DIS-103 | Ranking: while a Boost runs, its owner is a **boosted** candidate. For any viewer who can already see them (DIS-2..5, incognito DIS-91, exclusions DIS-3 — a Boost never widens anyone's filters), boosted candidates come right after the super likers (DIS-10 group 0) and ahead of the liked share and everyone else, in per-viewer, per-day random order. At most **30 %** of a page (rounded down, min 1) are boosted-first cards so decks stay varied; the rest of the boosted members fall back into the normal order and may lead the next page. |
| DIS-104 | Views: each time a running Boost's owner is served in a deck page, the Boost's `views` goes up by one (each viewer is served a card once, DIS-11, so this is about the number of people who saw it). Likes during the Boost = likes and super likes received between `starts_at` and `ends_at` that are still stored. |
| DIS-105 | `myBoost` query: `remaining`, `monthlyAllowance`, `resetsAt` (the next local 1st, `null` for Free), `active` (the running Boost or `null`) and `summary` (the latest ended Boost whose summary was not dismissed, or `null`). A `Boost` has `id`, `startsAt`, `endsAt`, `views`, `likes`. `dismissBoostSummary(input: { id })` sets `summary_seen_at`; dismissing twice is a no-op. |
| DIS-106 | Mobile: a Boost button (lightning, boost purple), the fifth round button under the deck after like (DIS-135). Idle: tap → confirm sheet "Be one of the top profiles in your area for 30 minutes" with the remaining count and "Boost me". Running: a ring around the button counts down the 30 minutes, tap shows the time left. Ended: a sheet "Your Boost is over — seen by {views} people, {likes} likes" with "OK" (dismisses). With `remaining = 0` the tap opens `/paywall` with entry `boost` (Free) or a sheet with the next reset date and the paywall link (paid). The paywall lists "1 free Boost every month". |
| DIS-107 | Web: the Discover page shows a running Boost as a badge with the countdown, and the ended summary once (dismissable). Starting a Boost is only in the app; on the web the Boost ⚡ button in the deck's action row (WEB-2) opens the "Get it in the app" dialog. |

## Passport

Phase: 🔵 Post-MVP (NOL-74). Paid. A member with `PASSPORT` sets a virtual location in another
city, swipes there as if they were in it, and returns home whenever they like.

| ID | Rule |
|---|---|
| DIS-110 | Places: a city catalog bundled with the API (about 200 cities: every major Vietnamese city plus the larger cities and capitals of the region and the world; id = a stable slug such as `vn-ha-noi`, name, country code, centre coordinates, population for ranking). No paid geocoding: it sits behind a `GeocodingProvider` interface (`search`, `get(placeId)`, `nearest(lat, lng)`), so a hosted provider can replace the bundled one later without touching callers. `searchPlaces(query, first = 10)` (`first` ≤ 20) matches city names and aliases case- and accent-insensitively (`ha noi`, `Hà Nội`, `Hanoi`, `saigon` all work), name prefix matches first, then by population. A query under 2 characters returns `[]`. A `Place` is `id`, `name`, `countryCode`, `countryName`; the country name is in the member's locale (EN / VI); city names are English except Vietnamese cities, which keep their Vietnamese spelling. |
| DIS-111 | `setPassportLocation({ placeId } \| { lat, lng })`: with `lat` / `lng` the API snaps to the nearest catalog city within 100 km (the passport is always a city centre, never an exact point). Refusals, in order: `ONBOARDING_REQUIRED` (not `active` or `paused`), `ENTITLEMENT_REQUIRED` (no `PASSPORT`), `PLACE_NOT_FOUND` (unknown id, invalid coordinates, or no city within 100 km). Setting the place already active is a no-op. One passport per member; a new one replaces the old one. `clearPassport` returns the member to their real location; clearing with no passport is a no-op and always allowed. |
| DIS-112 | `myPassport`: `active` (the `Place` in use, or `null` at home), `setAt`, `recent` (the last 5 distinct places set, newest first, the active one included) and `canUsePassport` (holds `PASSPORT` now). Recents survive `clearPassport` and a lapsed plan; the account purge deletes them. |
| DIS-113 | Viewer side: while the passport applies, the deck (DIS-2..5, DIS-10, DIS-20..23) uses the passport city centre as the viewer's location for everything: both sides' distance filters, distance ordering and auto-widen. The real location is not used and is still updated as usual (PRO-10). Distances on cards, full profiles, matches and chats are measured from the passport city too. |
| DIS-114 | Traveller side: the passport city is also where the traveller **is** for other members. They appear in the decks of people around that city (subject to both sides' filters as usual) and no longer in decks around their real location. Locals never see a distance to a traveller: `PublicProfile.distanceKm` is `null` and `PublicProfile.passportPlace` is the city, everywhere `PublicProfile` is returned (deck, `profileCard`, `profile`, matches, chats, likes-you, `myCardPreview`). Clients show "In {city}" with a plane icon in place of the distance line. `hideDistance` (DIS-86) does not hide the city: it reveals no real location. |
| DIS-115 | Entitlement: `PASSPORT` (Plus and Gold, [SUB entitlements](/specs/heart-flint/subscriptions)). The deck query checks the traveller's plan in the database, so a lapsed passport stops moving anyone at once; the viewer side and `PublicProfile` use the cached read of SUB-15 (within 5 minutes). On `subscriptions.ended` the passport is cleared (the member is home again), and `myPassport` clears a stored passport the member is no longer entitled to. Recents are kept, so re-subscribing is one tap away. |
| DIS-118 | Rate limit: at most 10 passport changes per member per 24 h (a fixed window that starts with the first change). Only a real move counts: setting the place already active and `clearPassport` are free. The 11th change → `RATE_LIMITED` (checked after `PLACE_NOT_FOUND`); the client shows "Too many changes, try again later". Counted in the cache; when the cache is down the limit is not applied (fails open: a passport move is not worth an outage). |
| DIS-116 | Mobile: a round plane button at the right of the Discover header (outlined at home, filled plum while passporting); while passporting a small chip with the city also sits above the deck and opens the same screen. Tap → the `/passport` screen: a search field (debounced), the recent list while the query is empty, "Back to my location" while a passport is active. Picking a city asks to confirm ("Swipe in {city}?") and then reloads the deck. Not entitled: the chip tap opens `/paywall` with entry `passport`. The paywall lists "Passport: swipe in any city". |
| DIS-117 | Web: the same chip on the Discover page opens a dialog with search, recents, confirm and "Back to my location". Not entitled: the "Get it in the app" dialog. |

## Top Picks

Phase: 🔵 Post-MVP (NOL-75).

A small daily set of members chosen for the viewer by a score, not by distance.
Module `discovery` (`services/top-picks.service.ts`), job on the `discovery` queue.

| ID | Rule |
|---|---|
| DIS-120 | Daily set: `TOP_PICKS.dailySize` = **10** picks per viewer. The `discovery.top-picks` job runs every day at 04:00 `Asia/Ho_Chi_Minh` and fans out into batches (`discovery.top-picks-batch`, 100 viewers each) for every `active`, onboarded member with a stored location who was active within the last 7 days. Each run replaces the viewer's set; a set expires `TOP_PICKS.ttlHours` = 26 h after it was made, so a late run never leaves a gap. The pick order is seeded with the `Asia/Ho_Chi_Minh` date of the run, the same zone as the schedule (ENG-89). A viewer who asks for picks with no live set (new member, inactive last night, job lost) gets one computed on the spot; an empty result is remembered for 1 hour so it is not recomputed on every open. |
| DIS-121 | Candidates: exactly the deck's candidates for V at rung 0 (DIS-2, DIS-3, DIS-4 with V's own filters, no auto-widen; DIS-91 incognito, DIS-113 / DIS-114 passport), minus members who liked or super liked V (they are already in the deck and in likes-you). The same `DiscoveryExclusions` feed both. |
| DIS-122 | Score (0–1), computed in the database:<br>• 0.25 × profile completeness: share of bio, job title, school, height, looking for, ≥ 3 interests, ≥ 3 lifestyle fields (PRO-80), ≥ 4 approved photos;<br>• 0.20 × verified (the PRO-131 badge is valid);<br>• 0.20 × activity: 1 within 24 h, 0.6 within 7 days, 0.2 otherwise;<br>• 0.25 × shared interests with V: shared / min(3, V's interest count), capped at 1 (0 when V has none);<br>• 0.10 × same `lookingFor` as V (both set). Ties: a per-viewer, per-day random value, then user id. The top `dailySize` are stored with their rank. |
| DIS-123 | Read time: `topPicks` returns the live set in rank order and drops, without refilling, every pick that is no longer a candidate: swiped by V anywhere (deck, Explore, Top Picks), blocked, matched, paused, banned, deleted, photos below the minimum. Two-way filters and distance are not re-checked until the next set (like DIS-26). A viewer with no live set gets one on demand, bounded: at most 2 sets are computed inside requests at once per process, each over the nearest 5 000 candidates (5 scan pages); a call that finds both slots busy answers an empty set (not remembered as empty) and queues a one-viewer `discovery.top-picks-batch` job. |
| DIS-124 | Access: entitlement `TOP_PICKS` (Gold and Platinum, [SUB entitlements](/specs/heart-flint/subscriptions)). With it, every pick is a full `DeckCard` and can be liked, super liked or passed from the grid. Without it (Free and Plus) only the set's first pick (rank 1) is a full card, while it is still a candidate; the others are server-blurred tiles (the MAT-27 blur: no user id, name, age or original photo URL) that open the paywall entry `top_picks`. Swiping the free pick reveals nothing new until the next set. |
| DIS-125 | `topPicks` → `{ cards: [DeckCard], locked: [LikePreview], total, unlocked, refreshesAt }`: `cards` = full cards (all for `TOP_PICKS`, else at most one), `locked` = blurred tiles for the rest, `total` = remaining picks, `unlocked` = holds `TOP_PICKS`, `refreshesAt` = next 04:00 `Asia/Ho_Chi_Minh`. Paused → empty; onboarding / no location → as DIS-1 / DIS-24. |
| DIS-126 | Swiping a pick is the ordinary `swipe` mutation: same limits (DIS-30..41), same match flow. A pick is a candidate, so DIS-26 accepts it. |

## Explore

Phase: 🔵 Post-MVP (NOL-75).

Themed decks: the normal deck with one extra filter. Free for every member.

| ID | Rule |
|---|---|
| DIS-130 | The catalog is `EXPLORE_THEMES` in `@repo/core` (keys and the filter); labels are EN / VI keys `explore.themes.<key>.title` / `.subtitle` in each client (web nests them under `discover.`, ENG-85). Themes: (table below) |

| Key | Filter |
|---|---|
| `long_term` | `lookingFor = LONG_TERM` |
| `new_friends` | `lookingFor = NEW_FRIENDS` |
| `short_term` | `lookingFor = SHORT_TERM` |
| `verified` | valid verified badge (PRO-131) |
| `shared_interests` | shares ≥ 1 interest with V (empty deck if V has none) |
| `travel` | an interest in travel, hiking, camping, beach |
| `foodies` | cooking, coffee, food, wine |
| `music_lovers` | music, concerts, karaoke |
| `fitness` | gym, running, yoga, football, badminton, swimming, cycling |
| `creatives` | photography, art, writing, fashion |
| `gamers` | gaming, anime, tech |
| `pet_lovers` | pets interest, or lifestyle pets dog / cat / dog and cat |

| ID | Rule |
|---|---|
| DIS-131 | `exploreDeck(input: { theme, first = 10, after })` returns `ExploreDeckOutput` (the `DiscoveryDeckOutput` fields) and follows DIS-1..5, DIS-10..13 and DIS-20..23 exactly, with the theme's filter added to the candidate query in the database. Unknown theme → `THEME_NOT_FOUND`. Served ids (DIS-11) are kept per viewer **and theme**. |
| DIS-132 | Swiping in Explore is the ordinary `swipe`: the same limits, matches and exclusions; a member swiped in a theme is gone from the deck and every other theme (DIS-3). |
| DIS-133 | Mobile: the Discover tab gets a segmented header "For you · Top Picks · Explore". Top Picks is a 2-column grid of cards (photo, name, age, an interest chip, a shared one first); tap → the full profile sheet with pass / super like / like (entitled) or the paywall `top_picks` (locked tiles and the free pick's "See all" banner). Explore is a grid of theme tiles; a tile opens `/discover/explore/[theme]`, the normal swipe deck with the theme title. |
| DIS-134 | Web: sidebar entries "Top Picks" (`/app/top-picks`) and "Explore" (`/app/explore`, theme deck at `/app/explore/[theme]`, the same deck component as Discover), as sub-entries under Discover in the sidebar and as "For you · Top Picks · Explore" tabs on those pages; the phone bottom bar keeps its four tabs. Locked tiles and the "See all" banner open the "Get it in the app" dialog (`top_picks`). |
| DIS-135 | Mobile look (Ember & Plum, `mockups/heart-flint-redesign.html` section 04): the header is a round discovery-settings button (opens `/profile/discovery`), the segment pill (DIS-133) and the Passport button (DIS-116). The card shows photo progress bars, then over a dark gradient the name, age and a blue Verified check (PRO-132), a meta line (recently-active dot DIS-84, distance or passport city, work or school) and up to three interest chips; LIKE / NOPE stamps fade in while dragging. Under the deck five round buttons: rewind (gold, small), pass (large), super like (blue, small, with what is left), like (green, large), Boost (purple, small, DIS-106). An Explore theme deck has no settings, segments, Passport or Boost. |

## Error codes

| Code | Rule |
|---|---|
| `ONBOARDING_REQUIRED` | DIS-1, DIS-101, DIS-111, DIS-125 |
| `LOCATION_REQUIRED` | DIS-1, DIS-24 |
| `PROFILE_PAUSED` | DIS-1, DIS-101 |
| `ALREADY_SWIPED` | DIS-27 |
| `NOT_FOUND` | DIS-14, DIS-26 |
| `LIKE_LIMIT_REACHED` | DIS-31 |
| `RATE_LIMITED` | DIS-33, DIS-118 |
| `SUPER_LIKE_LIMIT_REACHED` | DIS-41 |
| `ENTITLEMENT_REQUIRED` | DIS-51, DIS-85, DIS-90, DIS-111 |
| `REWIND_NOT_ALLOWED` | DIS-53 |
| `BOOST_ACTIVE` | DIS-101 |
| `NO_BOOSTS_LEFT` | DIS-101 |
| `PLACE_NOT_FOUND` | DIS-111 |
| `THEME_NOT_FOUND` | DIS-131 |

## Demo members (dev only)

`pnpm --filter api seed:demo` creates ~200 active, onboarded members (`users.is_demo`)
around Ho Chi Minh City and Hanoi (`SEED_DEMO_CENTRES`, `SEED_DEMO_COUNT`), with
profiles, discovery settings and 2–6 approved photos each in object storage. Re-running
replaces them. With `SEED_DEV_EMAIL` set, some of them like that account once the swipes
table exists.
