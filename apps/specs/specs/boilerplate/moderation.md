---
title: Moderation
description: Photo pipeline with AWS Rekognition screening, moderator queues, sanction actions, the ban list and the audit log.
order: 23
depends_on: ['boilerplate/safety']
prefixes: [MOD]
covers: 'Photo and video pipeline, Rekognition thresholds, queues, warn / suspend / ban / restore, member notices, appeals, selfie verification, ban list, audit log'
---

# Moderation

Phase: 🟢 MVP. Reports and flags come from [Safety](/specs/boilerplate/safety);
screens and permissions are in [Admin](/specs/boilerplate/admin).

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
| MOD-3 | Screening calls AWS Rekognition `DetectModerationLabels` with `MinConfidence = 50`, within 60 s of upload (a queue job, 3 retries; a sweep every minute re-adds lost jobs and screens pending photos that have no screening row). Face detection (`DetectFaces`) also runs for profile photos. |
| MOD-4 | **Thresholds** on the top-level label confidence: `Explicit Nudity`, `Sexual Activity`, or `Violence` ≥ **90** → `rejected`. Any moderation label (including `Suggestive`, `Visually Disturbing`, `Hate Symbols`, `Drugs & Tobacco`) between **50 and 90**, or `Explicit Nudity`/`Sexual Activity` between 50 and 90 → `needs_review` (the photo's public status stays `pending`, PRO-24; `needs_review` is a queue state). No labels ≥ 50 → `approved`. Thresholds are env settings in the MVP (MOD-29); moving them to app config is post-MVP. |
| MOD-5 | Profile photo with **no face detected** at confidence ≥ 90 is not rejected; it is `needs_review` only for the **first** photo (main photo). Faces are counted (`DetectFaces`) only for the photo at position 0 when it is screened; the queue item shows `faceCount` and reason `no_face`. A label decision wins over it (a rejected photo stays rejected). The stub sees no face in a key containing `noface`. |
| MOD-6 | If Rekognition fails after retries, the photo goes to `needs_review` (fail closed, never fail open). |
| MOD-7 | A `rejected` photo (automatic or by a moderator) is deleted from storage after 30 days, kept as evidence until then; the owner sees "Photo not allowed" with a link to Community Guidelines. On rejection the image is copied to `moderation/rejected/<review id>` (the copy survives the owner deleting the photo and the chat message releasing its file). A daily job (03:00) deletes that copy 30 days after the decision and takes a profile photo that is still rejected off the profile (its original then goes with the file cleanup). The screening row with its labels and hash stays; report evidence copies under `evidence/` are never touched. |
| MOD-8 | A profile with 0 `approved` photos is not shown in any deck (PRO-27). A `rejected` photo is removed and, if fewer than 2 non-rejected photos remain, the profile is left out of decks until the member uploads more (PRO-26). |
| MOD-9 | Re-uploading a photo whose perceptual hash matches a previously `rejected` photo of the same member is rejected immediately. Three automatic rejections in 24 h flag the member for review. The hash is a 64-bit dHash of the normalized image (MOD-91), stored on every screening; "matches" means at most 10 differing bits against any of the member's rejected photos (profile or chat). A match is rejected with reason `reupload_of_rejected` without calling the provider and counts as an automatic rejection. |
| MOD-10 | Photos are re-screened if a report with reason `inappropriate_photos` is filed against their owner (all approved photos queued at `urgent`, they stay visible until a decision). |
| MOD-11 | Chat photos use the same screening; `needs_review` chat photos are shown to the recipient only after approval and are blurred meanwhile with "Photo under review". |
| MOD-29 | `PHOTO_SCREENING_PROVIDER` (`stub` or `rekognition`) picks the screening backend; default `stub` outside production, `rekognition` in production. The stub approves everything except a storage key containing `nsfw` (rejected, `Explicit Nudity` 99) or `review` (queued, `Suggestive` 70). Thresholds: `PHOTO_SCREENING_REJECT_AT` (90), `PHOTO_SCREENING_REVIEW_AT` (50), `PHOTO_SCREENING_REJECT_LABELS` (comma list; default `Explicit Nudity, Explicit, Sexual Activity, Violence`, old and new Rekognition taxonomies). Rekognition reads the object through a signed URL and sends it as an EXIF-free JPEG ≤ 2048 px. Each screening is a `photo_reviews` row holding the labels and top confidence for the reviewer. |
| MOD-30 | A screening whose job was lost (the queue lost it, e.g. on a restart) is re-queued by a 10-minute sweep. |
| MOD-91 | **Stored originals carry no metadata.** Before screening, the job reads the original once and, when it is HEIC or carries EXIF / XMP / IPTC or a rotation, rewrites it under the same key: HEIC becomes JPEG, the orientation is applied, all metadata (GPS included) is dropped; JPEG, PNG and WebP keep their format. The profile photo row gets the new type, size and dimensions. An image that cannot be decoded is left as it is and screened as uploaded. The window between upload and this rewrite is short and the object is private (MOD-1) meanwhile. |

## Video pipeline

Phase: 🔵 Post-MVP (NOL-67).

Profile videos (PRO-150..154) go through the photo pipeline with these differences.

| Rule | Value |
|---|---|
| MOD-71 | Each screening is a `photo_reviews` row with kind `VIDEO` and `video_id`; it uses the same queue, job, retries, sweep, thresholds (MOD-4), fail-closed rule (MOD-6), evidence copy and 30-day purge (MOD-7, the purge deletes a video still rejected), automatic-rejection flag (MOD-9) and re-screen on an `inappropriate_photos` report (MOD-10). No face check (MOD-5), no metadata rewrite (MOD-91) and no perceptual hash (MOD-9 re-upload match). |
| MOD-72 | `VIDEO_SCREENING_PROVIDER` (`stub` or `rekognition`) picks the backend; default `stub` outside production, `rekognition` in production. The stub follows MOD-29 (`nsfw` rejects, `review` queues, by storage key). |
| MOD-73 | Rekognition: `StartContentModeration` on the S3 object (`MinConfidence = 50`; the bucket must be in AWS S3 in the Rekognition region, so MinIO uses the stub), then `GetContentModeration` polled every 5 s for up to 5 min inside the job. Labels are aggregated per name as the highest confidence anywhere in the clip, then classified as MOD-4. A timeout or a `FAILED` job counts as a provider failure (retry, then MOD-6). |
| MOD-74 | The photo queue shows video items with a muted player instead of the image (`kind: VIDEO`, `imageUrl` is the clip's signed URL); approve / reject work the same and set the video's status. |
| MOD-75 | Prompt answers are free text under the text rules (PRO-141); a moderator removes them with `clear_content` field `PROMPTS` (PRO-145). |

## Queues

| Queue | Fed by | Default priority | Target first-response time |
|---|---|---|---|
| Photos | `needs_review` photos | normal | 24 h |
| Reports | open reports, grouped by target | normal; `urgent` for `underage`, `harassment`, or auto-hide | 24 h normal, 4 h urgent |
| Flags | `suspected_bot`, 3 automatic rejections | normal | 48 h |
| Verification | `pending` selfie requests (MOD-64) | normal | 48 h |

| Rule | Value |
|---|---|
| MOD-12 | Items are **claimed** by one moderator at a time (30 min lock, auto-release on idle). Others see "being reviewed by {name}". |
| MOD-12a | `adminClaimQueueItem(type: PHOTO \| REPORT, id)` takes the claim or refreshes the caller's own for another 30 min (the admin screen calls it again while the item stays open; an idle tab lets it lapse). It needs the permission that decides the item (`photo:review`, `report:resolve`). When someone else holds a live claim it fails with `CLAIMED` and the holder. `adminReleaseQueueItem` drops the caller's own claim. Queue rows and the report detail carry `claim { moderatorId, moderatorName, claimedAt, expiresAt }`; `moderatorName` (and an appeal's `action.actorName`) is the staff `AdminAccount` email, since admin accounts have no name. Deciding an item someone else holds fails with `CLAIMED`; any decision ends the claim (resolving with an action ends the claims on every report it closes). Flags have no claims in the MVP. |
| MOD-13 | Ordering: `urgent` first, then oldest first. |
| MOD-14 | Each item shows what the moderator needs: for reports, the reason(s), notes, evidence snapshot, the target's photos and bio, the target's earlier reports and sanctions; for photos, the image, labels with confidence, and the owner's history. Reporter identity is shown to moderators, never to the target. |
| MOD-15 | Resolving an item requires choosing an action (below) or `dismiss`. A report resolved as `dismiss` is stored with `not_a_violation` or `no_action`. |

## Actions

| Action | Effect | Notes |
|---|---|---|
| `dismiss` | Closes the item. Lifts auto-hide if no other open reports remain. | Reason `not_a_violation` makes the reporter's reports count lower (SAF-17). |
| `approve_photo` / `reject_photo` | Sets the photo's status. | Reject requires a reason key. |
| `clear_content` | Blanks the target's bio (or other text field). | Member is not told which rule was broken beyond a generic notice. Fields: `BIO`, `JOB_TITLE`, `COMPANY`, `SCHOOL`, `PROMPTS` (all prompt answers, PRO-145). Needs `user:warn`. Does not change the status or close an auto-hide. |
| `warn` | Records a warning; the member sees a one-time dialog with a generic message and the Community Guidelines link on next open, dismissed with OK. | 3 warnings in 90 days: the case page prompts the moderator to suspend. |
| `suspend` | Suspends for **N days** (1–90, chosen by the moderator). Status `suspended` (ACC status table): all sessions are revoked; sign-in returns `ACCOUNT_SUSPENDED` with `until`, and the app shows "Your account is suspended until {date}"; the profile is out of discovery and matches/chats are unreachable for the other side while it lasts; no pushes. Ends automatically at `until`, with the matches intact. |
| `ban` | Permanent. Status `banned`: all sessions revoked, profile removed from discovery, matches ended (MAT-33). Every identity is added to the ban list (below). |
| `restore` | Lifts a suspension, ban or auto-hide. Removes the ban-list entries created by that ban. Matches ended by a ban are **not** reopened; suspension and auto-hide leave matches untouched. |

| Rule | Value |
|---|---|
| MOD-16 | All sanction actions require a written note (≥ 10 characters) and a reason key. The member is shown a generic message, not the moderator's note. |
| MOD-17 | Actions are atomic with their audit entry (one transaction). |
| MOD-18 | A moderator who confirms an `underage` report bans the member with reason key `underage`; the identities enter the ban list for good (ACC-70). |
| MOD-19 | A banned or suspended member can appeal the sanction once ([Appeals](#appeals), MOD-80..MOD-90). The support form ([App settings](/specs/boilerplate/app-settings#support)) stays open for anything else. |

| Rule | Value |
|---|---|
| MOD-31 | Report queue order: target auto-hidden first, then `urgent`, then the target's open-report count, then low-trust last, then oldest. `adminResolveReport` with `DISMISS` closes that report only (stored `no_action` unless `not_a_violation` is chosen) and lifts the auto-hide when no open report on the target remains. With `ACTION` it applies the chosen sanction and closes **every** open report on the target as `actioned` with the sanction as resolution, in the same transaction. |
| MOD-92 | `adminReportQueue` also filters by one `reason` (reports whose reasons include it). `adminModerationQueueCounts` (any admin) returns the report count per status, members with an open auto-hide flag, `needs_review` photos, the oldest open report and oldest pending photo dates, and the caller's live claims, for the admin home and the queue's status tabs. |
| MOD-39 | `adminFlagQueue(type)` (`flag:review`) lists unresolved flags (`LIKE_EVERYONE`, `RATE_LIMITED`, `AUTO_HIDDEN`, `PHOTO_REJECTIONS`, `OFFENSIVE_MESSAGES`) urgent first, then oldest, with the member's name and status and the flag's `details`. `adminDismissFlag(id)` (`flag:review`) closes one open flag with resolution `DISMISS`, audited as `flag.dismiss`; dismissing `AUTO_HIDDEN` also lifts the hide (SAF-22). A closed flag fails with `ALREADY_RESOLVED`. Sanctions are taken on the user page and close the auto-hide flag there (MOD-32). `adminModerationQueueCounts.openFlags` counts every unresolved flag. |
| MOD-32 | Any sanction (warn, suspend, ban, restore) closes an open auto-hide flag; `warn` and `restore` also move `hidden` back to `active`. A suspension ends through a delayed job at `until`, backed by an hourly sweep, audited with actor `system` and reason `suspension_expired`. A suspension or ban of a member pending deletion is written to the status kept for restore (ACC-62). |
| MOD-33 | Warnings reach the member through `myModerationNotices` (unacknowledged warnings, oldest first; no reason or note) and `acknowledgeModerationNotice` (the OK). |
| MOD-34 | Each sanction needs its permission (`user:warn`, `user:suspend`, `user:ban`, `user:restore`, and `content:clear` for `CLEAR_CONTENT`, MOD-35) on top of `report:resolve` when taken from a report. Queues need `report:read` / `photo:review`; the chat snapshot in a report needs `evidence:read`. |
| MOD-35 | `clear_content` is an `adminModerateUser` / `adminResolveReport` action type `CLEAR_CONTENT` with `field`; like other actions it needs a note and a reason key, is audited (`user.clear_content`, the old value in `before`) and, from a report, closes the target's open reports with resolution `CLEAR_CONTENT`. The member gets it through `myModerationNotices` as type `CLEAR_CONTENT` with the `field`, and acknowledges it like a warning. |

### Member notices (apps)

| Rule | Value |
|---|---|
| MOD-36 | Mobile checks `myModerationNotices` on open and on every return to the foreground while the member is in the main app (past onboarding). Web checks it when the member app layout mounts (after sign-in) and whenever the tab regains focus. A failed check shows nothing and retries on the next trigger. |
| MOD-37 | Each warning is a blocking dialog, oldest first, one at a time: title "A warning from our moderators", the generic message (with the warning's date, in the member's language; never the moderator's reason or note, MOD-16), a **Read the Community Guidelines** link (mobile: the in-app page, the dialog hides while it is open and comes back on return; web: `/community-guidelines` in a new tab) and **I understand**, which calls `acknowledgeModerationNotice` and shows the next one. No other way closes it; a failed acknowledge keeps it open with "Couldn't save that". |
| MOD-38 | Suspend and ban revoke every session, so the apps fall back to the sign-in screen on the next refresh. The next sign-in attempt returns `ACCOUNT_SUSPENDED` (with `until`) or `ACCOUNT_BANNED`, shown on the sign-in screen ("Your account is suspended until {date}." / "This account has been banned for breaking our Community Guidelines."). |

## Appeals

Phase: 🔵 Post-MVP (NOL-80). A member who is banned or suspended appeals the sanction from the
sign-in error screen; a moderator upholds or overturns it; the member hears back by email.

```
sign-in → ACCOUNT_BANNED / ACCOUNT_SUSPENDED + appealToken
        → banned screen (reason category, Community Guidelines, appeal form)
        → submitBanAppeal(token, message) → PENDING
        → moderator: UPHOLD (sanction stays) | OVERTURN (restore) → email to the member
```

| Rule | Value |
|---|---|
| MOD-80 | **Eligibility.** One appeal per sanction action: the member's current `BAN`, or `SUSPEND` while it lasts. A ban with reason key `underage` cannot be appealed in the app (age disputes need ID checks through the support form; its ban-list entries stay for good, MOD-18). A ban-list hit with no member behind it (an entry added by hand, MOD-23) has nothing to appeal. Warnings and cleared content are not appealable. |
| MOD-81 | **How a banned member authenticates.** They cannot hold a session, so the sign-in itself is the proof: an OTP, Google, Apple or Facebook sign-in refused with `ACCOUNT_BANNED` or `ACCOUNT_SUSPENDED` carries, next to `until`, `appealStatus` (`NONE`, `PENDING`, `UPHELD`, `OVERTURNED`, `UNAVAILABLE`), `reasonCategory` (the sanction's reason key, e.g. `harassment`; null for a hand-added entry) and, only when `appealStatus` is `NONE`, an `appealToken`. The token is random (32 bytes, base64url), stored in the cache as its SHA-256 for **30 minutes**, bound to the member and the sanction action, and **single-use**. Cache down: no token this time, signing in again retries. A session refresh refusal carries none of this. |
| MOD-82 | `submitBanAppeal(input: { appealToken, message, locale? })` needs no session. `message` is 20–2000 characters (trimmed). It burns the token and creates a `BanAppeal` (`PENDING`) for that action, returning `{ id, status, sanctionType, createdAt }`. A second appeal for the same action fails with `ALREADY_APPEALED`; an unknown, expired or used token with `APPEAL_TOKEN_INVALID`; a sanction that was lifted meanwhile with `NOT_ELIGIBLE`; a message out of range with `MESSAGE_LENGTH`. Rate limit: **5 submissions per IP per hour** (`RATE_LIMITED`). |
| MOD-83 | **SLA.** Appeals are worked oldest first, target first response **72 h**. A suspension that ends before the decision ends normally; its appeal stays in the queue and is decided like any other (an overturn then only clears the record and sends the mail). |
| MOD-84 | **Admin queue** `adminAppealQueue(status = PENDING, first, after)` (`report:read`): oldest first; each item shows the member (name, current status), the appeal message and date, the original action (type, reason key, moderator note, date, `until`, acting moderator), the member's reports (up to 20 newest, with reasons, status and a link to the report case where the evidence is, MOD-27 logs viewing it) and the ban-list entry count of that action. No claims in this version (like flags). `adminModerationQueueCounts.pendingAppeals` counts the `PENDING` appeals. |
| MOD-85 | **Decision** `adminDecideBanAppeal(input: { appealId, decision: UPHOLD \| OVERTURN, note })` (`report:resolve`; `OVERTURN` also needs `user:restore`). The note (≥ 10 characters) is internal, never shown to the member (MOD-16). A decided appeal fails with `ALREADY_RESOLVED`. |
| MOD-86 | **Overturn** runs `restore` (moderation.md Actions) with reason key `appeal_overturned` and the note, in the same transaction as the appeal update: status back to `active` (or `onboarding`), the ban-list entries that ban wrote are removed (MOD-22), matches ended by the ban stay ended. If the member is no longer sanctioned (suspension over, already restored) only the appeal is closed. |
| MOD-87 | **Audit.** Both decisions write `appeal.uphold` / `appeal.overturn` (entity `Appeal`, the appeal id, before/after status, the note, the action id); an overturn also writes the `user.restore` entry of the restore. The submission is not an admin action and is not audited; the row keeps the submitting IP. |
| MOD-88 | **Email.** After the decision commits, the member gets the `appeal-decided` mail (EN / VI by the appeal's locale, else the member's): overturned → "your account is restored, you can sign in again"; upheld → "the decision stands", with the Community Guidelines link. Generic text only, never the note. A member without a real email (phone-only, ACC-152) gets no mail and sees the outcome as `appealStatus` on the next sign-in attempt. A failed mail never fails the decision. |
| MOD-89 | **Apps.** Mobile: a refused sign-in with either code opens the **banned screen** (`/(auth)/banned`) instead of an inline error: title ("Your account is banned" / "Your account is suspended until {date}"), the reason category label ("Reason: Harassment"; unknown keys read "Other"), a **Community Guidelines** link (the in-app page), and by `appealStatus`: the appeal form (message box with a counter, Send) when a token is present; "Your appeal is being reviewed. We'll email you." for `PENDING`; "Your appeal was reviewed and the decision stands." for `UPHELD`; "Appeals aren't available for this decision. Contact support." with the support link for `UNAVAILABLE`. After sending: "Thanks. We'll review your appeal within 3 days and email you." Web: the same page at `/appeal` (unprefixed like sign-in, state kept in memory only, never in the URL); opened directly without a refused sign-in it shows "Sign in to appeal" with the sign-in link. |
| MOD-90 | Retention: appeals are kept with the moderation history (5 years, MOD-26) and survive the account purge like the actions. |

Errors: `APPEAL_TOKEN_INVALID`, `ALREADY_APPEALED`, `NOT_ELIGIBLE`, `MESSAGE_LENGTH`, `RATE_LIMITED`, `NOT_FOUND`, `ALREADY_RESOLVED`, `NOTE_REQUIRED`.

## Selfie verification

Phase: 🔵 Post-MVP (NOL-68). A member proves they match their photos with a posed selfie and
earns the blue **Verified** badge (PRO-130). Moderators review first; an automated
face check can take over the clear cases later. Badge display rules are in
[Profile](/specs/boilerplate/profile#verified-badge).

```
start → pose shown → selfie taken (front camera) → upload → pending
      → manual:  moderator → approved | rejected
      → auto:    face check → approved (high similarity) | pending (anything else, manual queue)
```

| Rule | Value |
|---|---|
| MOD-60 | `startVerification` (member) picks one **pose** at random from `PEACE_SIGN`, `THUMBS_UP`, `HAND_ON_CHIN`, `WAVE`, `TOUCH_NOSE`, `COVER_ONE_EYE` and returns `{ id, pose, uploadId, uploadUrl, expiresAt }`: a `STARTED` request holding the pose and a presigned PUT for the selfie (`files`, feature `VERIFICATION_SELFIE`, JPEG / PNG / WebP / HEIC ≤ 10 MB, never public, under the private prefix `files/<user>/verification_selfie/`). The member's app labels the pose with its own EN / VI text. A `STARTED` request older than 24 h is deleted. |
| MOD-61 | Refused with `NOT_ELIGIBLE` unless the member is `active`, `ALREADY_VERIFIED` while the badge is valid (PRO-131), `ALREADY_PENDING` while a request is `PENDING`, `NO_APPROVED_PHOTO` without an approved profile photo, and `TOO_MANY_ATTEMPTS` after 5 rejected requests in 24 h. |
| MOD-62 | `submitVerification(id)` confirms the upload exists with the declared size and type, attaches the file, and makes the request `PENDING` (owner only; idempotent). It snapshots the member's currently **approved** photo ids in `photoIds`. The app captures with the front camera only (`expo-camera`, no gallery, no picker); the web has no capture (WEB: Later) and shows the status only. |
| MOD-63 | `myVerification` returns the member's state: `status` (`NONE`, `PENDING`, `APPROVED`, `REJECTED`), `badge` (valid now, PRO-131), `reason` of the last rejection, `verifiedAt`, `attemptsLeft`. A decision is pushed to the member (`verification_decided`, [NTF-27](/specs/boilerplate/notifications), toggle `accountUpdates`); the app also refetches on focus. |
| MOD-64 | **Admin queue** `adminVerificationQueue` (`photo:review`): `PENDING` requests oldest first; each shows the selfie (signed URL, 10 min), the **pose** the member was asked for, the member's approved profile photos side by side (up to 9, position order), the member name, earlier rejected attempts, and for an automatic check the provider and similarity. Items are claimed like photos (MOD-12): `adminClaimQueueItem(type: VERIFICATION, id)`. `adminModerationQueueCounts.pendingVerifications` and `oldestPendingVerificationAt` feed the admin home. |
| MOD-65 | `adminReviewVerification(requestId, decision, reason?)` (`photo:review`): `APPROVE` or `REJECT`; reject needs a reason key from `pose_mismatch`, `face_mismatch`, `not_live`, `low_quality`, `multiple_people`, `other` (`REASON_REQUIRED`). Approve sets `profiles.verified_at` and `verified_photo_ids` (the snapshot) in the same transaction; both decisions are audited (`verification.approve` / `verification.reject`, entity `Verification`) and end the claim. A decided request fails with `ALREADY_RESOLVED`; another moderator's live claim with `CLAIMED`. The member sees only the generic text and a reason label, never the moderator. |
| MOD-66 | Re-verification: a member whose badge was dropped (PRO-131) or who wants to refresh it can start again; approval replaces `verified_photo_ids`. A new request while verified-and-valid is `ALREADY_VERIFIED`. |
| MOD-67 | **Retention**: the selfie is deleted from storage **30 days after the decision** (approve or reject; `selfie_deleted_at`) by the daily 03:30 job; the request row (pose, status, reason, reviewer, similarity, no image) stays for the audit trail. Deleting the account deletes selfies at the purge. A selfie is never shown to other members and never used for anything but this check. |
| MOD-68 | **Automated check** (`VERIFICATION_AUTO_APPROVE=true`; default `false`, every request waits for a moderator). A `FaceVerificationProvider` (`FACE_VERIFICATION_PROVIDER` = `stub` or `rekognition`; default `stub` outside production, `rekognition` in production) compares the selfie with the snapshot photos: `compare({ selfie, references }) → { faces, similarity }` where `faces` is the number of faces in the selfie at confidence ≥ 90 and `similarity` the best 0–100 score against any reference. Exactly one face and `similarity ≥ VERIFICATION_AUTO_APPROVE_AT` (default 95) → `APPROVED` with `method = AUTOMATIC`, no moderator. Anything else, **and any provider error**, leaves the request `PENDING` for a moderator (fail closed to manual; the automated check never rejects). The queue shows provider and similarity. |
| MOD-69 | Rekognition provider: `CompareFaces` (`SimilarityThreshold` 0, `QualityFilter` AUTO) with the selfie bytes as source and each reference as target, plus `DetectFaces` on the selfie; images are EXIF-free JPEG ≤ 2048 px. Credentials as the photo provider (`REKOGNITION_*`). The stub returns `faces = 1`, `similarity = 99`, except a storage key containing `noface` (0 faces) or `lowmatch` (similarity 50). **Face Liveness** (a Rekognition session driven by the client SDK that replaces the pose) is not built; the pose stays the liveness check and automatic approval does not verify it, which is why `auto` is opt-in. |
| MOD-70 | Discovery filter "verified only" is **not** in this version (Later); the badge is a trust signal only. The Explore theme `verified` (DIS-130) is the only verified-only deck. |

Errors: `NOT_ELIGIBLE`, `ALREADY_VERIFIED`, `ALREADY_PENDING`, `NO_APPROVED_PHOTO`, `TOO_MANY_ATTEMPTS`, `NOT_FOUND`, `UPLOAD_MISSING` (submit before the upload finished), `ALREADY_RESOLVED`, `CLAIMED`, `REASON_REQUIRED`.

## Ban list

The storage and checks are defined in [Accounts](/specs/boilerplate/accounts#ban-list)
(ACC-70 to ACC-74): identities are stored as HMAC hashes of the canonical email,
`google:<sub>` and `apple:<sub>`; a hit returns `ACCOUNT_BANNED` and creates no user.
This spec adds the moderation side:

| Rule | Value |
|---|---|
| MOD-20 | `ban` writes the ban-list entries (ACC-70) in the same transaction as the sanction and the audit entry. Phone hashes join the list when phone sign-in ships (post-MVP). |
| MOD-21 | The admin ban-list screen shows only the hash prefix, the identifier type (email, phone, sign-in identity), the date, the acting admin (`actorEmail`, the AdminAccount's email), the reason key and the banned member id (the list cannot be reversed into an email). Newest first, 50 per page. Add and remove are offered only with `ban_list:write`. |
| MOD-22 | Entries are removed by `restore` (those created by that member's bans, except reason `underage`, MOD-18) or manually by an `admin` with a note, both audited. A value already on the list keeps its original row. |
| MOD-23 | Adding an entry by hand (e.g. an email known to be abusive) takes the type, the raw value, a reason key (the sanction reasons, MOD-16) and a note (10+ characters), hashes the value, and never stores it. Requires role `admin`. Removing one by hand asks for a note in a confirm step (MOD-22). |
| MOD-24 | Deleting an account never clears a ban (ACC-64); the ban-list rows and audit trail survive the purge (ACC-61). |

## Audit log

| Rule | Value |
|---|---|
| MOD-25 | Every moderator and admin action is logged: actor, action, target type and id, reason key, note, before/after status, related report/photo ids, timestamp, IP. |
| MOD-26 | The log is **append-only**: no update or delete via any API. Retained for 5 years. |
| MOD-27 | Viewing a member's evidence or chat snapshot is also logged (`evidence_viewed`). |
| MOD-28 | A member's moderation history on the user detail page is built from this log plus reports ([Admin](/specs/boilerplate/admin#user-detail)). |

## Acceptance

1. A pending photo is invisible to everyone but its owner; a profile with 0 approved photos is absent from discovery.
2. Rekognition `Explicit Nudity` at 95 → `rejected`; at 70 → `needs_review`; no labels → `approved`; Rekognition error after retries → `needs_review`.
3. Suspending a member for 7 days revokes sessions, sign-in returns `ACCOUNT_SUSPENDED` with `until`, and after 7 days they can sign in again without any action.
4. A banned email, or a Google/Apple subject of the banned member, cannot sign up or sign in and gets `ACCOUNT_BANNED` (ACC-71).
5. Every action in 1–4 produces an audit entry; no endpoint can edit or delete one.
6. `restore` removes the ban-list entries created by that ban.
