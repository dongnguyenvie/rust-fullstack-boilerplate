---
title: Safety
description: Block, report (reasons, evidence, auto-hide), anti-spam rules and profile text rules.
order: 22
prefixes: [SAF]
covers: 'Block, block contacts, report reasons and evidence, auto-hide, anti-spam and swipe rate limits, profile text-rule scope'
---

# Safety

Applies principle 2 (*block beats everything*) and principle 3 (*negative actions
are never revealed*). Phase: 🟢 MVP. Moderator handling of reports is in
[Moderation](/specs/boilerplate/moderation).

## Block

| Rule | Value |
|---|---|
| SAF-1 | A member can block any other member from the card's full profile, the match list, and the chat header. |
| SAF-2 | A block is symmetric in effect (P2.1): neither side ever sees the other again. |
| SAF-3 | A block removes the pair from: discovery decks, likes-you and its count, match list, conversation list, chat ([Chat](/specs/boilerplate/chat) CHA-25), push ([Notifications](/specs/boilerplate/notifications#quiet-rules)), and profile lookups by id (`NOT_FOUND`, P2.2). The filter is applied in the database query (P2.5). |
| SAF-4 | Blocking ends any match between the pair (MAT-33) and ignores pending likes (P2.4), in the same transaction. |
| SAF-5 | The blocked member is told nothing (P3.1). Their client sees the generic `matches:removed` event and nothing else, identical to an unmatch (P3.2, MAT-33). |
| SAF-6 | **There is no unblock in the MVP** (P2.6). A blocked pair stays blocked and both swipe rows are kept. Blocks are deleted only by the account purge (P2.7, ACC-61). |
| SAF-7 | Blocking an already-blocked member is a no-op that returns success. Blocking yourself returns `INVALID_TARGET`. |
| SAF-8 | A ban hashes the banned member's identities into the ban list ([Moderation](/specs/boilerplate/moderation#ban-list)); that is separate from member-to-member blocks. |

## Block contacts

Phase: 🔵 Post-MVP (NOL-72). Mobile only. A member picks people from their phone book who should
never see them and whom they should never see, without those people being told.

| Rule | Value |
|---|---|
| SAF-47 | Entry: **Profile → Settings → Safety → Block contacts**. The member grants the OS contacts permission (declining changes nothing else), picks contacts or taps **Select all**, and confirms. Contacts are read only on the device while picking. |
| SAF-48 | What leaves the device: hashes only, never a name, number, email or any raw contact field. For each contact the client takes every phone number and every email address. Phones are parsed to E.164 (the same libphonenumber rules as ACC-150; numbers that do not parse to a valid number are skipped; a number without `+` uses the device region). Emails are trimmed and lower-cased. |
| SAF-49 | Hash = lower-case hex `SHA-256("<pepper>:<kind>:<value>")` with `kind` = `PHONE` or `EMAIL`. The pepper comes from the server with a **pepper version** (`contactBlockConfig`); every upload names the version it used. The pepper stops precomputed tables of all phone numbers; it is not a secret from the member and does not protect against someone who already holds a short candidate list, so the hashes are treated as personal data (SAF-52). |
| SAF-50 | `contact_blocks` rows: (owner, kind, hash, pepper version). Duplicates collapse. At most 5000 hashes per member; the client sends the first 5000 and says so. |
| SAF-51 | **Matching.** The server hashes each member's phone identity (ACC-150) and each email they hold (account email, identity emails; tombstone `.invalid` addresses excluded) with the same pepper into an index. Member A is excluded from member B's discovery, and B from A's (symmetric, as SAF-2), when a hash in B's contact blocks equals one of A's indexed hashes **or the other way round**. A member's own hashes never exclude themself. |
| SAF-52 | Retention: hashes are kept only while the member keeps them. **Re-sync** replaces the whole set; **Remove all** deletes it at once; the account purge (ACC-61) deletes it. They are never shown to moderation or used for anything but SAF-51. |
| SAF-53 | The effect is a quiet discovery exclusion through `DiscoveryExclusions`, nothing more. It is **not** a block: existing matches, chats and likes are untouched, there is no `matches:removed`, no flag, and neither side gets a signal. A pair that is already matched stays matched. |
| SAF-54 | The index follows identity changes (new phone or email) lazily: before an exclusion lookup or an upload, members whose identities changed since they were last indexed are re-indexed (bounded batch). A new account is therefore excluded from the next deck request on. |
| SAF-55 | The member sees the **count** of blocked contact hashes and when they last synced, can **Re-sync** (pick again; replaces the set) and **Remove all**. No contact names are listed: the server holds none. Dropping one person means re-syncing with a smaller selection. |
| SAF-56 | A stale pepper version is rejected with `PEPPER_OUTDATED`; the client refetches `contactBlockConfig`, re-hashes and retries once. Rotating the pepper = add a version, re-index, members re-sync; rows of the old version keep working until then. |
| SAF-57 | Copy never names the people picked and never says anyone is told. EN and VI keys under `safety.contacts.*`. |

## Report

### Reasons

| Key | EN label | VI label |
|---|---|---|
| `fake_profile` | Fake profile / not a real person | Hồ sơ giả / không phải người thật |
| `inappropriate_photos` | Inappropriate photos | Ảnh không phù hợp |
| `inappropriate_messages` | Inappropriate or offensive messages | Tin nhắn không phù hợp hoặc xúc phạm |
| `harassment` | Harassment or threats | Quấy rối hoặc đe dọa |
| `spam_scam` | Spam, scam or selling something | Spam, lừa đảo hoặc rao bán |
| `underage` | Appears to be under 18 | Có vẻ dưới 18 tuổi |
| `offline_behavior` | Bad behaviour in person | Hành vi xấu ngoài đời |
| `other` | Something else | Lý do khác |

An optional free-text note (max 500 characters) is allowed with any reason and
required for `other`.

### Rules

| Rule | Value |
|---|---|
| SAF-9 | Report entry points: card profile, match list, chat header menu, and a **member's profile reached from an old chat** (SAF-13). |
| SAF-10 | A report **also blocks** the target (SAF-1–SAF-5 apply immediately) in the same transaction. The reporter cannot choose to report without blocking. |
| SAF-11 | One open report per (reporter, target); reporting again within 30 days adds the new reason to the existing report instead of a second row. |
| SAF-12 | **From a chat**: the report attaches the last **50** messages of the conversation (both sides, in order, with timestamps and photo links) as an immutable evidence snapshot, plus the conversation id. Evidence is kept even though the conversation is closed by SAF-10 and outlives the normal 180-day message retention for as long as the report is open or actioned. |
| SAF-13 | **After unmatch**: Settings → Past matches lists people the member was matched with in the last 180 days (MAT-34), whatever the cause and whoever ended it, excluding pairs with a block. Each row has only Report. The same evidence snapshot rule applies; if the messages were already purged, the report is filed without evidence and says so. |
| SAF-14 | The reporter sees only "Thanks, we'll review this". They get no outcome message in the MVP. The target is never told (principle 3). |
| SAF-15 | Reports are rate limited: max 10 per reporter per day. Beyond that `RATE_LIMITED`. |
| SAF-16 | A report with `underage` hides the target from discovery immediately (P1.5) and raises the queue item to `urgent` ([Moderation](/specs/boilerplate/moderation#queues)). |
| SAF-17 | Reports from a member who is themselves banned, or who filed 5+ reports in the last 30 days that moderators dismissed as `not_a_violation`, are still stored but sorted lower and do not count toward auto-hide (SAF-19). |

## Auto-hide

| Rule | Value |
|---|---|
| SAF-18 | A profile is **auto-hidden** when it has open reports from **3 distinct members** within a rolling 30 days. |
| SAF-19 | Counted: reports from distinct reporters who are not excluded by SAF-17. Multiple reports by one reporter count once. |
| SAF-20 | Auto-hide sets the member's status to `hidden` ([Accounts](/specs/boilerplate/accounts#member-status)): removed from every deck and from likes-you; existing matches and chats are unchanged and still work (CHA-28). |
| SAF-21 | The hidden member sees no banner and no explanation; their app behaves normally except that they stop getting new people to like them (principle 3). |
| SAF-22 | The auto-hide ends only when a moderator resolves the case: `dismiss` or `restore` lifts it; `warn`, `suspend`, `ban` apply their own state ([Moderation](/specs/boilerplate/moderation#actions)). Reports resolved as `not_a_violation` no longer count toward SAF-18. |
| SAF-23 | Auto-hide creates an `urgent` queue item "auto-hidden profile". Target time to first review: 24 h. |

## Anti-spam

| Rule | Value |
|---|---|
| SAF-24 | **Like rate limit**: max 60 swipes (like + super like + pass) per minute and 1,000 per day per member. Beyond it the swipe call returns `RATE_LIMITED` with `resetsAt` and the deck pauses. Checked before the DIS-33 anti-bot cap (1,000 likes + super likes per rolling 24 h, passes not counted) and before the free like limit ([DIS-30](/specs/boilerplate/discovery#free-like-limit)); both caps apply, the first that refuses wins. |
| SAF-25 | **Message rate limits**: as [Chat](/specs/boilerplate/chat#rate-limits) CHA-30 to CHA-32. |
| SAF-26 | **Indiscriminate liker flag**: a member with **≥ 200 swipes** whose like ratio, `(likes + super likes) / total swipes`, is **> 95 %** is flagged `suspected_bot`. Computed over the member's last 200+ swipes (rolling window of the most recent 500 swipes if there are more) by a nightly job and re-checked on every 50th swipe. |
| SAF-27 | A flag creates a moderator queue item (`normal` priority) and **throttles** the member: swipes limited to 20 per hour until review. No message or notice is shown beyond a generic "slow down" on the rate limit error. |
| SAF-28 | Review outcomes: `clear` (flag removed, ratio ignored for 30 days), `warn`, `suspend`, `ban`. |
| SAF-29 | A device or IP creating more than 3 accounts in 24 h gets `RATE_LIMITED` at sign-up. Email OTP request limits are ACC-9 (10 per email per rolling 24 h, 30 per IP per hour). |

## Profile text rules

The checks themselves (phone numbers, links, emails, social handles, error
`TEXT_CONTACT_INFO`) are defined once, in [Profile](/specs/boilerplate/profile#text-rules)
(PRO-70 to PRO-74), and apply to first name, bio, job title, company and school.
This spec adds only the moderation side:

| Rule | Value |
|---|---|
| SAF-30 | Text rules apply to **profile fields**. Chat messages are not blocked for phone numbers or links in the MVP; they are covered by spam detection (CHA-32) and reports. |
| SAF-31 | Profanity and hate speech are not auto-rejected in the MVP; they are handled by reports. A moderator can blank a field with `clear_content` ([Moderation](/specs/boilerplate/moderation#actions)). |
| SAF-32 | A profile edit that fails a text rule is not saved and does not count against the member in any flag. |

## API

Module `safety`. Tables: `blocks`, `contact_blocks`, `contact_identity_hashes`, `contact_index_states`, `reports`, `report_snapshots`, `user_flags`, `offensive_send_confirmations` (CHA-65).

| Operation | Notes |
|---|---|
| `blockUser(input: { userId })` | SAF-1..7. Returns `{ ok: true }`, also when already blocked. Ends the pair's match with reason `block` through the matches module, so both clients get `matches:removed` and chats closes the conversation (CHA-25). Errors: `INVALID_TARGET` (self), `NOT_FOUND` (no such account). No `unblockUser` (SAF-6). |
| `reportUser(input: { userId, reason, details?, context, conversationId? })` | SAF-9..17. `reason` is the upper-case key of the table above (`FAKE_PROFILE`, …, `OFFLINE_BEHAVIOR`, `OTHER`); `context` is `PROFILE \| CHAT \| MATCH \| PAST_CONTACT`. Returns `{ ok: true }` ("Thanks, we'll review this"). Errors: `DETAILS_REQUIRED` (`OTHER` without a note), `RATE_LIMITED` (SAF-15), `NOT_FOUND` (a `conversationId` the two do not share), `INVALID_TARGET`. Without `conversationId`, `MATCH` and `PAST_CONTACT` use the pair's conversation if one still exists. |
| `contactBlockConfig` | SAF-49. `ContactBlockConfigOutput { pepper, pepperVersion, maxHashes }`. |
| `contactBlocks` | SAF-55. `{ summary { count, syncedAt, pepperVersion } }` (`count` 0 and `syncedAt` null when none). |
| `syncContactBlocks(input: { pepperVersion, hashes: [{ kind, hash }] })` | SAF-48..51. Replaces the member's whole set in one transaction and returns the new summary (`{ summary }`, as `contactBlocks`). Errors: `PEPPER_OUTDATED`, `INVALID_HASHES` (not 64 hex chars, or more than the max). |
| `removeAllContactBlocks` | SAF-52. Returns `{ ok: true }`. |
| `reportableContacts` | SAF-13. `{ contacts: [{ userId, matchId, firstName, photo, matchedAt, endedAt }] }`, newest end first, at most 100. Members no longer visible (suspended, banned, deleted) and blocked pairs drop out. |

Implementation rules not stated above:

| ID | Rule |
|---|---|
| SAF-33 | The report row, its evidence and the block are written in one transaction; ending the match follows right after commit (the block is already visible to every check, so nothing can slip through in between). |
| SAF-34 | Evidence (`report_snapshots`) is a snapshot taken before the block: profile text (first name, bio, job, company, school) and every non-deleted photo, plus the last 50 messages when there is a conversation (unsent ones included with their content and `unsentAt`, GIFs with their URLs, voice notes with their audio copied like photos; CHA-93). Each photo is **copied** in object storage under `evidence/<uuid>/…`, so a photo deletion, the CHA-27 purge or the ACC-61 purge cannot remove it; a failed copy keeps the original key with `copied: false`. A repeat report merged by SAF-11 adds a new snapshot row. A snapshot whose conversation was already purged says `purged: true`. |
| SAF-35 | Queue priority is stored on the report (`NORMAL \| URGENT`): `URGENT` for `UNDERAGE` and `HARASSMENT`, and for every open report on a member once they are auto-hidden. |
| SAF-36 | Low-trust reports (SAF-17) are marked `low_trust` at filing time. They neither count toward SAF-18 nor trigger the SAF-16 underage hide (so the hide cannot be used as a weapon by a reporter moderators keep dismissing). |
| SAF-37 | Auto-hide sets `ACTIVE` → `HIDDEN`. A member who is `PAUSED` at that moment stays paused; the open `AUTO_HIDDEN` flag keeps them out of every deck even after they unpause. Moderation lifts it with `SafetyService.liftAutoHide` (`HIDDEN` → `ACTIVE`, flag resolved). |
| SAF-38 | Flags (`user_flags`, one unresolved per member and type): `LIKE_EVERYONE` is the SAF-26 "suspected bot"; `RATE_LIMITED` is raised when a member hits the daily swipe cap (SAF-24), the daily report cap (SAF-15) or the CHA-32 spam check; `AUTO_HIDDEN` is SAF-16 / SAF-18 (`urgent`); `OFFENSIVE_MESSAGES` is 5 "Send anyway" on the chat "Are you sure?" prompt within 7 days (CHA-66). SAF-26 re-checks run on every 50th swipe counted by the swipe guard and nightly at 04:00 for everyone who swiped in the last 24 h. |
| SAF-39 | All hard rate limits (SAF-15, SAF-24, SAF-27 and the CHA-30..32 message limits) live in one config, `RATE_LIMITS` in the safety module; chats reads its numbers from it. Swipe limits are fixed windows checked before every new swipe (a DIS-27 replay is free); the error is `RATE_LIMITED` with `resetsAt`. |
| SAF-40 | Other modules ask through a `BlockChecker` interface they declare in their own biz (profiles, discovery, swipes, matches, chats, ENG-473), which `module/safety/port` satisfies with `IsBlockedEitherWay(a, b)` / `BlockedIDs(userId)`. Discovery also gets an exclusion provider (`discovery/port.ExclusionProvider`) excluding blocked pairs and auto-hidden members. |
| SAF-41 | The account purge deletes the member's blocks (P2.7). Reports and evidence are kept for moderation. |

Events (after commit): `safety.blocked`, `safety.reported` (with reasons, so moderation can re-screen photos for `INAPPROPRIATE_PHOTOS`, MOD-10), `safety.autoHidden`, `safety.flagged`.

## Mobile client

| Rule | Value |
|---|---|
| SAF-42 | Entry points: **Report {name}** and **Block {name}** at the end of the Discover full profile; the match profile's menu (with Unmatch); the conversation header's ⋯ menu. The past-contacts list is **Profile → Settings → Safety** (SAF-13), which also links the in-app Community Guidelines page (APP-14a). |
| SAF-43 | **Block**: a confirm dialog ("You won't see each other again … They won't be told. This can't be undone.") then `blockUser`. `NOT_FOUND` counts as done (the member is gone anyway). |
| SAF-44 | **Report**: reason list (the eight reasons above, in that order) → note step (optional, required for "Something else", 500 characters, says the member will also be blocked) → `reportUser` with `context` `PROFILE`, `MATCH`, `CHAT` (+ `conversationId`) or `PAST_CONTACT` → confirmation "Thanks, we'll review this" that says the member is blocked and will not know. The reason step links the Community Guidelines (closing the sheet, nothing is sent). |
| SAF-45 | After a block, or when the report confirmation closes, the member leaves the client at once: the deck card (and rewind history), the match list row, the conversation row and unread count; likes-you refetches on focus. The match profile and the conversation then leave; the deck stays. While the report confirmation is up, the screen underneath stays even though the server already ended the match. |
| SAF-46 | A rejected report (`RATE_LIMITED`, `DETAILS_REQUIRED`, network) keeps the note step open with the message; a failed block shows a toast. |

## Acceptance

1. After A blocks B, neither appears in the other's discovery deck, "Likes you", matches or chat; B's request for A's profile by id returns `NOT_FOUND`.
2. Reporting B from a chat blocks B and stores the last 50 messages (or all if fewer) as evidence.
3. Three reports from three distinct members within 30 days hide the profile from discovery; three reports from one member do not.
4. A member with 200 swipes and 191 likes (95.5 %) is flagged; 190 likes (95.0 %) is not; 199 swipes at 100 % is not.
5. Bio "text me 0901 234 567" is rejected; "I love 90s music" is accepted.
6. Reporting after the other member unmatched works from Settings → Past matches.
7. After A syncs a contact whose number is B's phone identity, neither appears in the other's deck while an existing match stays; after **Remove all** both can appear again.
