---
title: Profile
description: Onboarding, photos, profile fields, prompts, video, Spotify, looking-for, preview, discovery settings, pause, and the contact-info text rules.
order: 12
depends_on: ['heart-flint/_index', 'heart-flint/accounts']
prefixes: [PRO]
covers: 'Onboarding, location, photos, profile fields, lifestyle, verified badge, prompts, video, Spotify / Instagram, preview, discovery settings, pause, text rules'
---

# Profile

Modules: `profiles` (fields, onboarding, settings, pause, text rules) and `photos`
(photo rows, order, moderation status; uploads go through `files`). Principles:
[P1, P6](/specs/heart-flint/_index). Phase: 🟢 MVP.

## Onboarding

| ID | Rule |
|---|---|
| PRO-1 | A new member (status `onboarding`, see [Accounts](/specs/heart-flint/accounts)) completes these steps in order:<br>1. first name, 2. birthday, 3. gender, 4. who to meet, 5. photos (≥ 2), 6. location. "Looking for" and the optional fields (PRO-30) are offered after onboarding, not required. |
| PRO-2 | Each step is saved on the server when submitted. Reopening the app resumes at the first step that is not complete. |
| PRO-3 | First name: 1–30 characters after trimming; Unicode letters (Vietnamese diacritics included), spaces, `-` and `'` only → else `INVALID_FIRST_NAME`. Text rules (PRO-70) apply. Editable later. |
| PRO-4 | Birthday: a calendar date. Age (P1.1) < 18 → `UNDERAGE`, the account is deleted and the identity blocked for 365 days (P1.2). Age > 100 → `INVALID_BIRTHDAY`. Before saving, the client shows "You're {age}. Your birthday can't be changed later." and the member confirms; the API stores `birthday` and `birthday_confirmed_at`. After that no member mutation accepts `birthday` (P1.3) → `BIRTHDAY_LOCKED`. |
| PRO-4a | API: `confirmBirthday(birthday)` is the only call that sets the birthday; the client asks for confirmation before calling it. A future date → `INVALID_BIRTHDAY`. On `UNDERAGE` the account is set to `deleted` and purged at once (no restore), and each identity value (canonical email, `google:<sub>`, `apple:<sub>`) is stored as an HMAC for 365 days; a new account carrying one of them gets `UNDERAGE` from `confirmBirthday` whatever date it sends (P1.2). |
| PRO-4b | API: `me` returns `onboarding { completed, nextStep }` with `nextStep` one of `NAME`, `BIRTHDAY`, `GENDER`, `INTERESTED_IN`, `PHOTOS`, `LOCATION`, `DONE`. `updateOnboarding` saves any subset of first name, gender and who to meet. `completeOnboarding` requires every step plus the current consent → else `ONBOARDING_INCOMPLETE` with `nextStep` (or `consentRequired: true`); it is idempotent once done. |
| PRO-5 | Gender: one of `woman`, `man`, `nonbinary`. `showGender` (default `true`) controls whether it is printed on the card; it is always used for filtering. |
| PRO-6 | Who to meet (`interestedIn`): a non-empty set of `woman`, `man`, `nonbinary`. "Everyone" in the UI = all three. This is the same field as the discovery-settings genders (PRO-52). |
| PRO-7 | Photos: at least 2 uploaded, non-rejected photos (PRO-20). |
| PRO-8 | Location: the device's latitude / longitude (GPS on mobile, browser geolocation on web). Without granted permission onboarding cannot finish; the screen explains why and links to the OS settings. |
| PRO-9 | When the last step is saved, status becomes `active` and `onboarded_at = now`. Until then the member appears in no deck and every swipe / deck call returns `ONBOARDING_REQUIRED`. |

## Mobile client (onboarding)

| ID | Rule |
|---|---|
| PRO-100 | One screen per PRO-1 step under `(onboarding)`, with a progress bar (step n of 6) and a back arrow from step 2 on. The first step offers Sign out instead. Back pops to the previous step; after a resume the previous step is opened instead, prefilled from the saved values. |
| PRO-101 | The group entry reads `me.onboarding.nextStep` and opens that step (PRO-2), so a restart resumes where the member left off. |
| PRO-102 | First name is checked locally against PRO-3 before it is sent and prefilled from the Google / Apple name when there is one. |
| PRO-103 | Birthday: native date picker (iOS spinner, Android dialog) limited to the last 100 years, the age shown live, then the PRO-4 confirm dialog. The date is sent as the calendar date the member picked (`YYYY-MM-DD`). Under 18 is not checked locally: the API decides, and `UNDERAGE` opens a blocking screen ("Heart Flint is for adults only … your account has been deleted") whose only action clears the local session. A confirmed birthday is shown read-only. |
| PRO-104 | "Who to meet" offers the three genders plus "Everyone", which toggles all three (PRO-6). |
| PRO-105 | Photos: a 3×3 grid of server photos in position order, uploads in flight, then empty slots. An empty slot offers the library (multi-select up to the free slots) or the camera. Each image is resized to 1080 px on the long edge and re-encoded as JPEG 0.8 (EXIF dropped, PRO-21), then uploaded per PRO-28 with per-tile progress. Uploads run in parallel but confirms run one at a time in pick order, so the first picked photo takes the lower position (a retry confirms after the uploads already queued). A failed tile shows the reason, Retry and Remove; a retry after a stored PUT only repeats the confirm. Pending photos carry "Under review", rejected ones the removal notice. Continue needs 2 non-rejected photos and no upload in flight. The profile tab reuses the grid. |
| PRO-106 | Location: an explain screen, then the foreground permission. When it is denied for good the button opens the OS settings and the screen re-checks when the app returns. On grant the client sends the current position (last known as a fallback) and the device time zone, then `completeOnboarding`, and opens Discover. |

## Mobile client (profile tab)

| ID | Rule |
|---|---|
| PRO-110 | The Profile tab shows the main photo (first non-rejected), first name and age, a "Paused" badge while paused, and a completion card with a progress bar and one hint for the most valuable missing item. Completion is a client-only score: 4+ non-rejected photos 30 % (fewer add nothing), bio 20 %, interests 15 %, looking for 10 %, job title or company 10 %, school 8 %, height 7 %; the card is hidden at 100 %. A gear icon opens Settings ([Accounts](/specs/heart-flint/accounts), ACC-128). |
| PRO-111 | Edit profile, photos: the PRO-105 grid, plus drag to reorder: hold a photo ~250 ms, drag it to another photo slot, release → `reorderPhotos` with the full order (PRO-22); a refused or failed save puts the tiles back. Uploads in flight and empty slots come after the photos and do not move. Deleting the last photos that would leave fewer than 2 non-rejected ones is stopped locally with the `PHOTOS_MIN` text (PRO-23). |
| PRO-112 | Edit profile, fields: bio (multiline), interests, looking for, job title, company, school, height (digits only, 120–220 checked locally) and the `showGender` switch, each with a character counter at its limit. One Save button sends only the changed fields (an emptied field as `null`). While typing, `findContactInfo` from `@repo/core` warns under the field; `TEXT_CONTACT_INFO` and `INVALID_PROFILE_FIELD` are shown under the field named in the error's `field`, with a message per `rule`. |
| PRO-113 | Interests: chips for the 30 catalog keys (translated `interests.<key>`, `profile.interests.<key>` on web), "n of 5 selected"; once 5 are chosen the others are disabled. Looking for: four chips, tapping the selected one clears it. |
| PRO-114 | The card and the full profile live in `features/profile-card`, so Discover renders the very same components: photo with tap-left / tap-right paging and progress bars, name and age, work line (job "at" company) or else school, distance; the full profile (sheet) adds every photo, gender when shown, height, looking for, bio and interests. |
| PRO-115 | Preview renders that card from `myCardPreview` (PRO-40, refetched on every open), with a note counting the photos not shown yet (pending or rejected, from `myPhotos`). |
| PRO-116 | Discovery settings: distance slider 2–160 km, a two-thumb age slider 18–80 (shown as "80+"), the three genders plus "Everyone" (the last one cannot be removed, PRO-52) and the `widenWhenEmpty` switch. Each change is saved when the thumb is released or the option tapped (PRO-54). |
| PRO-117 | Pause: a switch with the explanation "hidden from Discover, matches and chats stay" → `pauseProfile` / `resumeProfile`; `PAUSE_NOT_ALLOWED` is shown under it. |

## Location

| ID | Rule |
|---|---|
| PRO-10 | The client sends its location on every app open and when it moved more than 1 km since the last update, at most once per 15 min. The API stores the coordinates and `location_updated_at`. |
| PRO-10a | API: `updateLocation(lat, lng, timeZone?)` stores the coordinates as given; lat outside −90…90 or lng outside −180…180 → `INVALID_LOCATION`. An update within `USERS_LOCATION_MIN_INTERVAL_S` (default 900 s) of the previous one is ignored unless it moved more than 1 km; it is not an error. |
| PRO-11 | Exact coordinates are never returned to another member. Distance is shown in whole km, rounded up, minimum 1 ("1 km away"). |
| PRO-12 | The member's IANA time zone (from the device) is stored with the location; it sets the super-like day boundary ([DIS-41](/specs/heart-flint/discovery)). Default `UTC`. |

## Photos

| ID | Rule |
|---|---|
| PRO-20 | A profile has 2–9 photos. Uploading a 10th → `PHOTOS_MAX`. |
| PRO-21 | Accepted input: JPEG, PNG, WebP, HEIC; ≤ 10 MB; shortest side ≥ 320 px → else `PHOTO_INVALID`. **MVP:** the client compresses to JPEG (longest side ≤ 1600 px) and strips EXIF (including GPS) before upload, and the server checks type, size and the reported dimensions. As a backstop the screening job rewrites any stored original that is HEIC or still carries metadata as a clean image under the same key (MOD-91). **Post-MVP:** resized renditions for display. |
| PRO-22 | Photos have `position` 0–8, contiguous. Position 0 is the main photo shown first on the card and in match lists. `reorderPhotos(ids[])` takes the complete ordered list of the member's photo ids; any missing or foreign id → `INVALID_ORDER`. `confirmPhotoUpload` takes an optional `position` (the intended slot): the photo is inserted there and later photos shift down; omitted or beyond the end means last. Parallel uploads confirmed out of order still end up in the order the member picked. |
| PRO-23 | Deleting a photo that would leave fewer than 2 non-rejected photos → `PHOTOS_MIN`. Positions are compacted after a delete. The rule applies once onboarding is complete; during onboarding photos can be deleted freely. Deleting a `rejected` photo is always allowed. Deletion is soft (the row keeps `deleted_at`); the storage object is removed by the background file cleanup. |
| PRO-24 | Moderation status: `pending` → `approved` \| `rejected`. Every upload is screened automatically (NSFW classifier) within 60 s; below the threshold → `approved`, otherwise it waits for a moderator. Details belong to the moderation spec. |
| PRO-25 | Other members see only `approved` photos, in position order. The owner sees all their photos with a "under review" badge on `pending` ones. |
| PRO-26 | A `rejected` photo is removed from the profile and the owner gets an in-app notice "A photo was removed because it breaks the Community Guidelines." If fewer than 2 non-rejected photos remain, the profile is left out of decks until the member uploads more; the app prompts them. |
| PRO-27 | A profile with 0 approved photos is not shown in any deck ([DIS-2](/specs/heart-flint/discovery)). |
| PRO-28 | Upload flow: `createPhotoUpload(contentType, sizeBytes)` checks PRO-20 / PRO-21 and returns an `uploadId` and a presigned PUT URL (private object, MOD-1). The client PUTs the bytes with the same `Content-Type` and length, then calls `confirmPhotoUpload(uploadId, width, height)`: the server checks the object exists with the declared size and type, creates the photo at the next position with status `pending`, and emits `photos.photoUploaded`, which starts screening (MOD-3). Confirm is idempotent. Unconfirmed uploads are discarded after 24 h. |
| PRO-29 | A `rejected` photo keeps its position and counts toward `PHOTOS_MAX` (the owner still sees it, MOD-7); the member deletes rejected photos themselves to free the slot. In development `PHOTO_SCREENING_PROVIDER=stub` approves every photo within seconds (MOD-29). |
| PRO-39 | A photo's `url` is a short-lived signed GET URL (the storage presign TTL, 15 min by default), or a CDN URL when `PHOTO_CDN_URL` is set. Clients refetch rather than cache URLs. |

## Profile fields

All optional, all editable at any time, all shown on the card when set.

| ID | Field | Rule |
|---|---|---|
| PRO-30 | Bio | ≤ 500 characters, text rules apply |
| PRO-31 | Interests | 0–5 keys from the fixed list below |
| PRO-32 | Job title | ≤ 50 characters, text rules apply |
| PRO-33 | Company | ≤ 50 characters, text rules apply |
| PRO-34 | School | ≤ 80 characters, text rules apply |
| PRO-35 | Height | integer cm, 120–220 |
| PRO-36 | Looking for | one of `long_term`, `short_term`, `new_friends`, `not_sure` |

| ID | Rule |
|---|---|
| PRO-37 | Interest keys live in `packages/core` and are translated (EN / VI); the API rejects unknown keys → `INVALID_INTEREST`. MVP list (30): `travel`, `hiking`, `camping`, `beach`, `gym`, `running`, `yoga`, `football`, `badminton`, `swimming`, `cycling`, `cooking`, `coffee`, `food`, `wine`, `music`, `concerts`, `karaoke`, `movies`, `anime`, `reading`, `writing`, `photography`, `art`, `fashion`, `gaming`, `tech`, `pets`, `volunteering`, `startups`. |
| PRO-38 | Height is shown in cm for every locale in MVP. |
| PRO-38a | API: `myProfile` and `updateProfile(input)`. The update is partial: an omitted field is kept, `null` or an empty string clears it. Text is trimmed and whitespace runs collapsed (at most one blank line kept in the bio). A text field over its length or a height outside 120–220 → `INVALID_PROFILE_FIELD` with `field`; more than 5 interests or an unknown key → `INVALID_INTEREST`. `showGender` (PRO-5), `showRecentlyActive` ([DIS-82](/specs/heart-flint/discovery)) and the paid `hideAge` / `hideDistance` ([DIS-85](/specs/heart-flint/discovery)) and `incognito` ([DIS-90](/specs/heart-flint/discovery)) are saved here too. Nothing is stored when any field fails. |
| PRO-38b | API: `profile(input: { userId })` returns `{ profile }`, another member's public view: `firstName`, `age`, `distanceKm` (from the viewer, PRO-11; `null` when either side has no location; either is `null` when hidden, DIS-86), approved photos in order, `bio`, `interests`, `jobTitle`, `company`, `school`, `heightCm`, `lookingFor`, the lifestyle fields (PRO-80), `recentlyActive` ([DIS-81](/specs/heart-flint/discovery)), and `gender` only when `showGender`. Never birthday, coordinates, email or status. Visible only when the target's status is `active`, `paused` or `hidden` (matches and chats keep working, PRO-61) and the two are not a blocked pair in either direction (P2.1); otherwise `NOT_FOUND` (P3.4). Block checks go through a `BlockChecker` that safety binds; until then nobody is blocked. `ProfilesService.publicProfiles(viewerId, userIds)` is the batch form other modules use (fixed number of queries). |

## Lifestyle

Phase: 🔵 Post-MVP (NOL-66). Seven optional single-choice fields that describe how a member
lives. Like the other profile fields they are optional, editable at any time and
shown on the card when set.

| Field | API field | Options (enum keys in `packages/core`) |
|---|---|---|
| Smoking | `smoking` | `NEVER`, `SOCIALLY`, `REGULARLY`, `TRYING_TO_QUIT` |
| Drinking | `drinking` | `NEVER`, `SOBER`, `SOCIALLY`, `REGULARLY` |
| Workout | `workout` | `NEVER`, `SOMETIMES`, `OFTEN`, `EVERY_DAY` |
| Pets | `pets` | `DOG`, `CAT`, `DOG_AND_CAT`, `OTHER`, `NONE`, `WANT_ONE`, `ALLERGIC` |
| Diet | `diet` | `OMNIVORE`, `VEGETARIAN`, `VEGAN`, `PESCATARIAN`, `HALAL`, `KOSHER`, `OTHER` |
| Zodiac | `zodiac` | `ARIES`, `TAURUS`, `GEMINI`, `CANCER`, `LEO`, `VIRGO`, `LIBRA`, `SCORPIO`, `SAGITTARIUS`, `CAPRICORN`, `AQUARIUS`, `PISCES` |
| Religion | `religion` | `AGNOSTIC`, `ATHEIST`, `BUDDHIST`, `CATHOLIC`, `CHRISTIAN`, `HINDU`, `MUSLIM`, `JEWISH`, `CAO_DAI`, `HOA_HAO`, `SPIRITUAL`, `OTHER` |

| ID | Rule |
|---|---|
| PRO-80 | Lifestyle fields: `smoking`, `drinking`, `workout`, `pets`, `diet`, `zodiac` and `religion`, each one optional single choice from the options in the table above. |

| ID | Rule |
|---|---|
| PRO-81 | Field order and option lists live in `packages/core` (`LIFESTYLE_FIELDS`, one TypeScript enum per field); the clients render pickers and chips from it, so adding an option is a core change plus two locale keys per app (`lifestyle.<field>.options.<KEY>`, `profile.lifestyle.…` on web, EN / VI). |
| PRO-82 | "Prefer not to say" is not stored as a value: it is the picker's first chip and saves `null`, which is also the default. A `null` field is not shown to anyone. There is no separate "hidden" flag; a member who does not want a value shown leaves it empty. |
| PRO-83 | API: `updateProfile` accepts each field (partial, PRO-38a: omitted keeps, `null` clears). A value outside the enum is refused by the request schema (422 `INVALID_REQUEST`, ENG-51) before the use case runs. `myProfile`, `profile`, the deck card (DIS-13), `myCardPreview` and every other `PublicProfile` return them; they are public to whoever may see the profile (PRO-38b). |
| PRO-84 | Lifestyle fields are not discovery filters and do not affect deck order (P6). They do not count toward the profile completion score (PRO-110). |
| PRO-85 | Edit UI (mobile and web): a "Lifestyle" section in Edit profile with one row per field in PRO-80 order; each row shows a chip group of "Prefer not to say" plus the options, single choice. The value is saved with the rest of the form (PRO-112, WEB-42), sent only when changed. |
| PRO-86 | Display: the full profile shows a "Lifestyle" section after interests, one chip per set field: the field's icon plus the option label (a cigarette icon + "Smokes socially"); fields left empty are skipped and the section is hidden when none is set. The compact swipe card stays as it is (name, age, work, distance). |

## Verified badge

Phase: 🔵 Post-MVP (NOL-68).

| ID | Rule |
|---|---|
| PRO-130 | A member whose selfie verification was approved ([Moderation](/specs/heart-flint/moderation#selfie-verification), MOD-60..70) has a blue "Verified" badge. `profiles.verified_at` records when and `profiles.verified_photo_ids` the approved photos that were checked. |
| PRO-131 | The badge is **valid** only while the member's current main photo (position 0, approved) is one of `verified_photo_ids`. Making a photo that was uploaded after the check the main photo drops the badge until the member verifies again (MOD-66); other photo changes (adding, deleting, reordering among checked photos) keep it. Evaluated when a card is built, so no job is needed; `verified_at` stays for history. |
| PRO-132 | Every card shape carries `verified: boolean` (the deck card, a match's profile, the chat header, the full profile, `myCardPreview`): a blue check next to the first name on the card and on the full profile, with the accessible label "Verified". The badge never changes ranking in this version. |
| PRO-133 | Profile tab (mobile): a "Get verified" row opens the verification flow; it shows "Verified", "Under review" or the last rejection reason with "Try again". Web shows the same state read-only with "Verify in the Heart Flint app". |

## Prompts, video and connected accounts

Phase: 🔵 Post-MVP (NOL-67). Three optional additions that give a profile more personality:
answered prompts, one short video and a connected Spotify account. None of them is
required, none counts toward the completion score (PRO-110) and none is a discovery
filter or changes deck order (P6).

### Prompts

| ID | Rule |
|---|---|
| PRO-140 | The prompt catalog lives in `packages/core` (`PROFILE_PROMPTS`): a stable key plus the EN and VI question text, e.g. `perfect_sunday` "My perfect Sunday" / "Chủ nhật hoàn hảo của tôi". The clients render the question from the catalog in the member's locale; the API stores and returns only the key. Adding a prompt is a core change; removing one is not allowed while answers use it (retire it with `retired: true`: kept for display, hidden from the picker). |
| PRO-141 | A member answers up to **3** prompts, each prompt at most once. An answer is 1–150 characters after the PRO-38a clean-up (trimmed, whitespace runs collapsed, no blank lines), and the text rules (PRO-69..74) apply. |
| PRO-142 | API: `updateProfile(input.prompts)` replaces the whole list in the order given (that order is the display order); `[]` or `null` clears it, omitted keeps it. More than 3, a repeated key or an unknown or retired key → `INVALID_PROMPT`; an empty or too long answer → `INVALID_PROFILE_FIELD` with `field: "prompts.<index>"`; contact info → `TEXT_CONTACT_INFO` with the same `field`. Nothing is stored when any of them fails (PRO-38a). `myProfile` and every `PublicProfile` return `prompts { key answer }` in order. |
| PRO-143 | Display: the full profile interleaves prompts with photos: photo 1, prompt 1, photo 2, prompt 2, photo 3, prompt 3, then the remaining photos (a prompt with no photo left to follow simply comes next). Each prompt is a card with the question in small text and the answer large. The compact swipe card stays as it is. |
| PRO-144 | Edit UI (mobile and web): a "Prompts" section in Edit profile with up to 3 rows (question + answer, a `n / 150` counter, `findContactInfo` warning while typing), "Add a prompt" opening the catalog (prompts already used are disabled), a remove button per row and up / down to reorder. Saved with the rest of the form, sent only when the list changed. |
| PRO-145 | Moderation: `clear_content` gets the field `PROMPTS`, which removes all of the member's answers (the old ones go to the audit entry only); the member gets the usual clear-content notice. |

### Video

| ID | Rule |
|---|---|
| PRO-150 | One profile video per member: MP4 or QuickTime (H.264 / HEVC) or WebM, ≤ **30 MB**, ≤ **15 s**. It does not count toward the 2–9 photos and is never the main photo. Other input → `VIDEO_INVALID`. |
| PRO-151 | Upload flow, like photos (PRO-28): `createVideoUpload(contentType, sizeBytes, durationMs)` checks PRO-150 and returns an `uploadId` and a presigned PUT URL (private object, feature `PROFILE_VIDEO`); the client PUTs, then `confirmVideoUpload(uploadId, durationMs, width, height)` checks the stored object and creates the video `pending`. The duration is the client's measurement (picker / `<video>` metadata), refused above 15 000 ms; the server does not decode the clip. Confirming a new video replaces the previous one at once (soft delete, its file goes to the file cleanup). `deleteVideo` removes it. Confirm is idempotent; unconfirmed uploads are discarded after 24 h. |
| PRO-152 | Screening is asynchronous and uses the photo pipeline ([Moderation](/specs/heart-flint/moderation), MOD-71..75): `pending` → `approved` \| `rejected`, `needs_review` waits in the photo queue for a moderator. The owner sees the status ("Under review", "Video not allowed"); others see only an `approved` video. A rejected video stays visible to the owner until they delete or replace it, or the 30-day purge removes it (MOD-7). |
| PRO-153 | API: `myVideo` (the owner's video in any status, or `null`) and `PublicProfile.video { url durationMs width height }` (approved only, else `null`). `url` is a short-lived signed GET URL (or the CDN URL, PRO-39). |
| PRO-154 | Clients: mobile records nothing; it picks a clip from the library with the system picker limited to 15 s (`videoMaxDuration`), web takes a file and reads its duration and size from a `<video>` element before uploading. Playback uses `expo-video` on mobile and an HTML5 `<video>` on web: **muted, looped, inline, autoplay**, no sound toggle in this version. In the full profile the video sits right after the first photo; the compact card does not play it. The Edit profile "Video" section shows the clip with its status, Replace and Delete. |

### Spotify

| ID | Rule |
|---|---|
| PRO-160 | A member may connect Spotify to show their **top artists** and one **anthem** track. Connect uses the Authorization Code flow with **PKCE** (S256), run by the API so tokens never reach a client: `connectSpotify(client: MOBILE \| WEB)` returns an authorize URL (scope `user-top-read`, `state` and the code verifier kept 10 min in Redis). The client opens it (mobile: `WebBrowser.openAuthSessionAsync` back to `heartflint://spotify`; web: a full-page redirect). Spotify redirects to `GET /api/oauth/spotify/callback`, which exchanges the code, stores the tokens encrypted (AES-GCM, `APP_ENCRYPTION_KEY`) in `connected_accounts`, reads the top artists and redirects to `heartflint://spotify?result=<r>` or `<PUBLIC_WEB_URL>/app/profile?spotify=<r>` with `r` one of `connected`, `denied`, `failed`. A Spotify account already connected to another member is moved to the new one. |
| PRO-161 | Stored: up to 10 top artists (`medium_term`: id, name, image URL) and the anthem (track id, title, artists, album image URL, 30 s preview URL when Spotify gives one). The profile shows the first 6 artists and the anthem. |
| PRO-162 | Anthem: `spotifyTopTracks` lists the member's top 20 tracks and `searchSpotifyTracks(query)` searches the catalog (both with the member's token); `setSpotifyAnthem(trackId)` stores one, `null` clears it. Without an anthem only the artists are shown. These calls without a connected account → `SPOTIFY_NOT_CONNECTED`. |
| PRO-163 | Refresh is server-side: an expired access token is refreshed with the refresh token before any call; a daily job re-reads top artists for accounts not refreshed for 7 days. A refresh refused by Spotify (`invalid_grant`: the member removed the app) disconnects the account. |
| PRO-164 | `disconnectSpotify` deletes the row and every cached artist and track at once (Spotify has no token revoke endpoint; the member can also remove the app under Spotify account → Apps). Account purge (ACC-61) deletes it too. |
| PRO-165 | API: `myConnectedAccounts` → `spotify { displayName topArtists anthem connectedAt }` or `null`; `PublicProfile.spotify { topArtists anthem }` or `null`. Every item carries a `spotifyUrl` that the **server** builds from the Spotify id (`https://open.spotify.com/artist/<id>`, `…/track/<id>`). |
| PRO-166 | Display: the full profile shows "My top artists on Spotify" (round images with names, each opens its `spotifyUrl`) and "My anthem" (album art, title, artists, opens in Spotify), after interests and lifestyle. Edit profile has a "Spotify" section: Connect, or the artists, the anthem picker and Disconnect. |
| PRO-167 | Providers are chosen by env: with `SPOTIFY_CLIENT_ID` set the real Spotify Web API is used; without it (development) a stub returns fixed artists and tracks and its authorize URL points straight back to the callback with `code=stub`. Env: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` (optional; with PKCE the app can be a public client), `SPOTIFY_REDIRECT_URI` (registered in the Spotify dashboard; default `http://127.0.0.1:7001/api/oauth/spotify/callback`), `APP_ENCRYPTION_KEY`, `PUBLIC_WEB_URL`. A Spotify app in development mode only admits allow-listed users; production needs Spotify's extended quota. |
| PRO-168 | Connected-account links are the only links on a profile: they are built by the server, never typed by the member. The free-text rules (PRO-70..74) are unchanged and still refuse links in bio, prompts and the other text fields. |

### Instagram

| ID | Rule |
|---|---|
| PRO-170 | Not built. The Instagram Basic Display API, the only API that let a personal account share its photos with a third-party app, was shut down by Meta on 4 December 2024. The remaining Instagram API (Instagram Login / Graph API) serves only Business and Creator accounts and each permission needs App Review, so it cannot back a dating-profile photo strip. Revisit if Meta offers a consumer API again; the `connected_accounts` table already has a `provider` column. |

## Preview

| ID | Rule |
|---|---|
| PRO-40 | "Preview" shows my own card exactly as another member would see it: the API's `myCardPreview` returns the same card shape as the deck ([DIS-13](/specs/heart-flint/discovery)), with approved photos only and distance fixed to "1 km away", or no distance line when others would see none (Hide my distance applies, DIS-86; passporting, DIS-114). |
| PRO-41 | (withdrawn → PRO-115) |

## Discovery settings

| ID | Rule |
|---|---|
| PRO-50 | Max distance: integer km, 2–160, default 80. |
| PRO-51 | Age range: `ageMin`, `ageMax` integers, 18 ≤ `ageMin` ≤ `ageMax` ≤ 80; `80` means "80 and over". Default: own age − 5 to own age + 5, clamped to 18–80. Out of range → `INVALID_AGE_RANGE`. |
| PRO-52 | Genders shown: `interestedIn` (PRO-6), non-empty. |
| PRO-53 | `widenWhenEmpty` (UI: "Show people slightly out of my range when I run out"): boolean, default `true` ([DIS-20](/specs/heart-flint/discovery)). |
| PRO-54 | Changes apply to the next deck request; cards already loaded on the client are not re-filtered. |
| PRO-55 | These settings are also what other members are checked against (two-way filters, P6.1). |
| PRO-56 | API: `myDiscoverySettings` and `updateDiscoverySettings(input)` (partial; `showGenders` writes `interestedIn`). Distance out of range → `INVALID_DISTANCE`. A `discovery_preferences` row with the defaults is stored when onboarding completes; before that the defaults are computed on read. |

## Pause

| ID | Rule |
|---|---|
| PRO-60 | A member can pause their profile from the Profile tab (PRO-117); status `paused`. |
| PRO-61 | While paused: they appear in no deck and no likes-you list, their own deck call returns an empty deck with `paused: true` (no swiping), and matches and chats keep working both ways. |
| PRO-62 | Likes they sent before pausing stay stored but are left out of the targets' likes-you lists and decks until they unpause ([MAT-25](/specs/heart-flint/matching)); no match can form with a paused member. |
| PRO-63 | Unpause sets status back to `active` immediately. There is no limit on how often a member pauses. |
| PRO-64 | API: `pauseProfile` (`active` → `paused`, stores `paused_at`) and `resumeProfile` (`paused` → `active`); both idempotent. An `onboarding` member → `ONBOARDING_REQUIRED`; any other status (`hidden`, `suspended`, `banned`) → `PAUSE_NOT_ALLOWED`, so pausing can never lift a moderation state. |

## Text rules

Apply to first name, bio, job title, company and school. The same checker lives
in `packages/core` (`findContactInfo`) so clients can warn while typing; the API
is authoritative (`assertNoContactInfo(text, field)`).

| ID | Rule |
|---|---|
| PRO-69 | Text is normalised before the rules run: NFKC (full-width digits and letters become ASCII), lowercase, diacritics stripped (`đ` → `d`), `(dot)` / `[dot]` / ` dot ` → `.`, `(at)` / `[at]` → `@`, and spaces around `.` and `@` removed (`gmail . com` → `gmail.com`). |

| ID | Rule |
|---|---|
| PRO-70 | Reject phone numbers: any run of ≥ 8 digits after removing spaces, `.`, `-`, `(`, `)`, `/` and `+` (covers `+84 90 123 4567`, `0901.234.567`). |
| PRO-71 | Reject links: `http://`, `https://`, `www.`, or `<word>.<tld>` where tld is one of `com`, `net`, `org`, `io`, `me`, `co`, `vn`, `app`, `link`, `ly`, `gg`, `xyz` (case-insensitive). |
| PRO-72 | Reject email addresses (`<x>@<y>.<z>`). |
| PRO-73 | Reject social handles: `@` followed by ≥ 3 of `[A-Za-z0-9._]` (anywhere, e.g. `follow @john_99`; an email is reported as PRO-72, not here); an `@` with spaces on both sides counts only when the next word looks like a handle (contains `.` or `_`, or a letter later followed by a digit: `me @ john_99`), so prose like `dinner @ 7pm` passes; or one of `instagram`, `insta`, `ig`, `snapchat`, `snap`, `sc`, `tiktok`, `telegram`, `tele`, `zalo`, `facebook`, `fb`, `whatsapp`, `wa`, `line`, `kakao`, `wechat` followed (after optional spaces) by `:` or `@` or `-` and a word. Also `instagram`, `insta`, `ig`, `snapchat`, `tiktok`, `telegram`, `zalo`, `facebook`, `fb`, `whatsapp`, `kakao`, `wechat` followed by a space and a handle-like word (≥ 3 characters containing a digit, `.` or `_`), e.g. `ig john_99`. Everyday words (`line`, `snap`, `tele`) need the separator. |
| PRO-74 | A rejected field returns `TEXT_CONTACT_INFO` with `field` and `rule` (`PHONE`, `LINK`, `EMAIL`, `SOCIAL_HANDLE`); nothing is saved from that mutation. |

## Error codes

| Code | Rule |
|---|---|
| `ONBOARDING_REQUIRED` | PRO-9 |
| `INVALID_FIRST_NAME` | PRO-3 |
| `UNDERAGE` / `INVALID_BIRTHDAY` / `BIRTHDAY_LOCKED` | PRO-4 |
| `ONBOARDING_INCOMPLETE` | PRO-4b |
| `INVALID_LOCATION` | PRO-10a |
| `PHOTOS_MAX` / `PHOTOS_MIN` | PRO-20, PRO-23 (extra `max` / `min`) |
| `PHOTO_INVALID` | PRO-21 (extras: `contentTypes` and `maxBytes`, or `minSidePx`) |
| `FILE_UNAVAILABLE` | PRO-21, PRO-150: the upload is no longer pending (ENG-56) |
| `INVALID_ORDER` | PRO-22 |
| `INVALID_INTEREST` | PRO-37, PRO-38a |
| `INVALID_PROFILE_FIELD` | PRO-38a |
| `INVALID_AGE_RANGE` | PRO-51 |
| `INVALID_DISTANCE` | PRO-56 |
| `PAUSE_NOT_ALLOWED` | PRO-64 |
| `NOT_FOUND` | PRO-38b |
| `TEXT_CONTACT_INFO` | PRO-74 |
| `INVALID_PROMPT` | PRO-142 |
| `VIDEO_INVALID` | PRO-150, PRO-151 |
| `SPOTIFY_NOT_CONNECTED` | PRO-162 |
