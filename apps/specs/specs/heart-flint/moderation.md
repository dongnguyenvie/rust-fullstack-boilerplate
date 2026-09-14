---
title: Moderation
description: Photo pipeline with AWS Rekognition screening, moderator queues, sanction actions, the ban list and the audit log.
order: 23
depends_on: ['heart-flint/safety']
---

# Moderation

Phase: 🟢 MVP. Reports and flags come from [Safety](/specs/heart-flint/safety);
screens and permissions are in [Admin](/specs/heart-flint/admin).

## Photo pipeline

Applies to profile photos and chat photos.

```
upload → pending → automatic screening → approved
                                       → needs_review → moderator → approved | rejected
                                       → rejected
```

| Rule | Value |
|---|---|
| MOD-1 | Upload goes to private object storage under a random key; the original is never publicly readable. A photo row starts as `pending`. |
| MOD-2 | A `pending` profile photo is **visible only to its owner**, with an "under review" badge (PRO-25). It is never shown in discovery, matches or chats until `approved`. |
| MOD-3 | Screening calls AWS Rekognition `DetectModerationLabels` with `MinConfidence = 50`, within 60 s of upload (BullMQ job, 3 retries). Face detection (`DetectFaces`) also runs for profile photos. |
| MOD-4 | **Thresholds** on the top-level label confidence: `Explicit Nudity`, `Sexual Activity`, or `Violence` ≥ **90** → `rejected`. Any moderation label (including `Suggestive`, `Visually Disturbing`, `Hate Symbols`, `Drugs & Tobacco`) between **50 and 90**, or `Explicit Nudity`/`Sexual Activity` between 50 and 90 → `needs_review` (the photo's public status stays `pending`, PRO-24; `needs_review` is a queue state). No labels ≥ 50 → `approved`. Thresholds live in app config so they can change without a deploy. |
| MOD-5 | Profile photo with **no face detected** at confidence ≥ 90 is not rejected; it is `needs_review` only for the **first** photo (main photo). |
| MOD-6 | If Rekognition fails after retries, the photo goes to `needs_review` (fail closed, never fail open). |
| MOD-7 | A `rejected` photo (automatic or by a moderator) is deleted from storage after 30 days, kept as evidence until then; the owner sees "Photo not allowed" with a link to Community Guidelines. |
| MOD-8 | A profile with 0 `approved` photos is not shown in any deck (PRO-27). A `rejected` photo is removed and, if fewer than 2 non-rejected photos remain, the profile is left out of decks until the member uploads more (PRO-26). |
| MOD-9 | Re-uploading a photo whose perceptual hash matches a previously `rejected` photo of the same member is rejected immediately. Three automatic rejections in 24 h flag the member for review. |
| MOD-10 | Photos are re-screened if a report with reason `inappropriate_photos` is filed against their owner (all approved photos queued at `urgent`, they stay visible until a decision). |
| MOD-11 | Chat photos use the same screening; `needs_review` chat photos are shown to the recipient only after approval and are blurred meanwhile with "Photo under review". |

## Queues

| Queue | Fed by | Default priority | Target first-response time |
|---|---|---|---|
| Photos | `needs_review` photos | normal | 24 h |
| Reports | open reports, grouped by target | normal; `urgent` for `underage`, `harassment`, or auto-hide | 24 h normal, 4 h urgent |
| Flags | `suspected_bot`, 3 automatic rejections | normal | 48 h |

| Rule | Value |
|---|---|
| MOD-12 | Items are **claimed** by one moderator at a time (30 min lock, auto-release on idle). Others see "being reviewed by {name}". |
| MOD-13 | Ordering: `urgent` first, then oldest first. |
| MOD-14 | Each item shows what the moderator needs: for reports, the reason(s), notes, evidence snapshot, the target's photos and bio, the target's earlier reports and sanctions; for photos, the image, labels with confidence, and the owner's history. Reporter identity is shown to moderators, never to the target. |
| MOD-15 | Resolving an item requires choosing an action (below) or `dismiss`. A report resolved as `dismiss` is stored with `not_a_violation` or `no_action`. |

## Actions

| Action | Effect | Notes |
|---|---|---|
| `dismiss` | Closes the item. Lifts auto-hide if no other open reports remain. | Reason `not_a_violation` makes the reporter's reports count lower (SAF-17). |
| `approve_photo` / `reject_photo` | Sets the photo's status. | Reject requires a reason key. |
| `clear_content` | Blanks the target's bio (or other text field). | Member is not told which rule was broken beyond a generic notice. |
| `warn` | Records a warning; the member sees a one-time dialog with a generic message and the Community Guidelines link on next open, dismissed with OK. | 3 warnings in 90 days: the case page prompts the moderator to suspend. |
| `suspend` | Suspends for **N days** (1–90, chosen by the moderator). Status `suspended` (ACC status table): all sessions are revoked; sign-in returns `ACCOUNT_SUSPENDED` with `until`, and the app shows "Your account is suspended until {date}"; the profile is out of discovery and matches/chats are unreachable for the other side while it lasts; no pushes. Ends automatically at `until`, with the matches intact. |
| `ban` | Permanent. Status `banned`: all sessions revoked, profile removed from discovery, matches ended (MAT-33). Every identity is added to the ban list (below). |
| `restore` | Lifts a suspension, ban or auto-hide. Removes the ban-list entries created by that ban. Matches ended by a ban are **not** reopened; suspension and auto-hide leave matches untouched. |

| Rule | Value |
|---|---|
| MOD-16 | All sanction actions require a written note (≥ 10 characters) and a reason key. The member is shown a generic message, not the moderator's note. |
| MOD-17 | Actions are atomic with their audit entry (one transaction). |
| MOD-18 | A moderator who confirms an `underage` report bans the member with reason key `underage`; the identities enter the ban list for good (ACC-70). |
| MOD-19 | There is no member-facing appeal in the MVP (post-MVP). The support form ([App settings](/specs/heart-flint/app-settings#support)) is the only contact route. |

## Ban list

The storage and checks are defined in [Accounts](/specs/heart-flint/accounts#ban-list)
(ACC-70 to ACC-74): identities are stored as HMAC hashes of the canonical email,
`google:<sub>` and `apple:<sub>`; a hit returns `ACCOUNT_BANNED` and creates no user.
This spec adds the moderation side:

| Rule | Value |
|---|---|
| MOD-20 | `ban` writes the ban-list entries (ACC-70) in the same transaction as the sanction and the audit entry. Phone hashes join the list when phone sign-in ships (post-MVP). |
| MOD-21 | The admin ban-list screen shows only the hash prefix, the date, the acting admin, the reason key and the banned member id (the list cannot be reversed into an email). |
| MOD-22 | Entries are removed by `restore` (those created by that ban) or manually by an `admin` with a note, both audited. |
| MOD-23 | Adding an entry by hand (e.g. an email known to be abusive) takes the raw value, hashes it, and never stores it. Requires role `admin`. |
| MOD-24 | Deleting an account never clears a ban (ACC-64); the ban-list rows and audit trail survive the purge (ACC-61). |

## Audit log

| Rule | Value |
|---|---|
| MOD-25 | Every moderator and admin action is logged: actor, action, target type and id, reason key, note, before/after status, related report/photo ids, timestamp, IP. |
| MOD-26 | The log is **append-only**: no update or delete via any API. Retained for 5 years. |
| MOD-27 | Viewing a member's evidence or chat snapshot is also logged (`evidence_viewed`). |
| MOD-28 | A member's moderation history on the user detail page is built from this log plus reports ([Admin](/specs/heart-flint/admin#user-detail)). |

## Acceptance

1. A pending photo is invisible to everyone but its owner; a profile with 0 approved photos is absent from discovery.
2. Rekognition `Explicit Nudity` at 95 → `rejected`; at 70 → `needs_review`; no labels → `approved`; Rekognition error after retries → `needs_review`.
3. Suspending a member for 7 days revokes sessions, sign-in returns `ACCOUNT_SUSPENDED` with `until`, and after 7 days they can sign in again without any action.
4. A banned email, or a Google/Apple subject of the banned member, cannot sign up or sign in and gets `ACCOUNT_BANNED` (ACC-71).
5. Every action in 1–4 produces an audit entry; no endpoint can edit or delete one.
6. `restore` removes the ban-list entries created by that ban.
