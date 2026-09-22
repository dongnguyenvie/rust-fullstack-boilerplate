---
title: Notifications
description: Push notifications for new match, new message and Super Like received — Expo push tokens per device, deep links, per-type settings and the quiet rules.
order: 21
---

# Notifications

Phase: 🟢 MVP. Push only — marketing email is ⏳ Later. In-app, the badge counts
and match/chat lists are the source of truth; push is a nudge.

## Types

| Type key | Trigger | Recipient | Title / body (EN) | Deep link |
|---|---|---|---|---|
| `new_match` | A match is created | **Both** members | "It's a match!" / "You and {firstName} liked each other." | `heartflint://matches/{matchId}` |
| `new_message` | A message is stored in an open conversation | The other member | "{firstName}" / text preview (first 80 chars) or "📷 Photo" | `heartflint://chats/{conversationId}` |
| `super_like` | Someone Super Likes me | Receiver | "Someone super liked you!" / "Open Heart Flint to see." | `heartflint://discover` (the sender is first in the deck, DIS-42) |

Texts exist in EN and VI, chosen by the receiver's app language
([App settings](/specs/heart-flint/app-settings)). The `super_like` push never carries a name or photo, for any plan (DIS-42).

## Delivery rules

| Rule | Value |
|---|---|
| NTF-1 | Delivered through the Expo push service; one BullMQ job per notification, retried up to 3 times with backoff. |
| NTF-2 | `new_message` is sent only if the recipient has no live chat subscription for that conversation. |
| NTF-3 | Message pushes in the same conversation within 60 s are collapsed into one notification ("{firstName} sent 3 messages") using a collapse id. |
| NTF-4 | At most 1 `super_like` push per sender-receiver pair and at most 10 per receiver per day; extra Super Likes still arrive in-app. |
| NTF-5 | iOS badge = total unread across open conversations (see [Chat](/specs/heart-flint/chat) CHA-20), set in every push and cleared by the app when it reads them. |
| NTF-6 | Push content never contains a phone number, email or exact location. |

## Devices and tokens

| Rule | Value |
|---|---|
| NTF-7 | The app registers an Expo push token with `registerPushToken(token, platform, deviceId)` after sign-in and after the OS permission is granted. |
| NTF-8 | One row per (member, deviceId). Re-registering updates the token and `lastSeenAt`. |
| NTF-9 | Sign-out on a device deletes that device's token; "sign out everywhere" deletes all. Deleting the account deletes all tokens. |
| NTF-10 | When Expo reports `DeviceNotRegistered` for a token, the token is deleted. Tokens not seen for 90 days are purged. |
| NTF-11 | The OS permission prompt is asked after onboarding finishes (not at launch), with a pre-prompt explaining why. If denied, Settings shows a link to the OS settings. |
| NTF-12 | Web has no push in the MVP; the web app relies on live subscriptions only. |

## Settings

| Rule | Value |
|---|---|
| NTF-13 | Per-type toggles `newMatch`, `newMessage`, `superLike`; all default **on**. Stored server-side per member, so they apply to every device. |
| NTF-14 | The server checks the toggle at send time; a type switched off sends nothing. In-app badges and lists are unaffected. |
| NTF-15 | There is no per-conversation mute in the MVP (⏳ Later). |

## Quiet rules

No push is sent when any of these is true (checked at send time, not enqueue time):

1. The two members have a block between them in either direction (principle 2).
2. The match was unmatched, or the conversation is `closed`.
3. The sender or the recipient is suspended, banned or deleted (hidden and paused members keep their chats, so their message pushes still go out).
4. The recipient switched that type off (NTF-14).
5. The recipient has no token.

A skipped push is not an error and is not retried. Nobody learns that a push was
suppressed (principle 3).

## Deep links

| Rule | Value |
|---|---|
| NTF-16 | Tapping a push opens the target from a cold start, background or foreground. If the target is no longer valid (unmatched, blocked), the app opens the matching list screen and shows nothing about why (P3.1). |
| NTF-17 | A link requires a signed-in session; otherwise the app signs in first and then continues to the target. |
| NTF-18 | Web uses the same targets as paths: `/app/matches/{id}`, `/app/chats/{id}`, `/app/discover`. |

## API

GraphQL, member-guarded. Code: `apps/api/src/modules/notifications`, worker in `@queue/notifications`.

| Operation | Behaviour |
|---|---|
| `registerPushToken(token, deviceId, platform)` | Upsert on (member, deviceId). The token must be an Expo push token (`INVALID_PUSH_TOKEN` otherwise). A token already held by another member or device is moved to this one. Stores the member's language for the row and clears `disabledAt`. |
| `unregisterPushToken(token)` | Deletes the member's row for that token. |
| `notificationPreferences` / `updateNotificationPreferences(input)` | Reads / changes `newMatch`, `newMessage`, `superLike`; a member with no row has all three on. |

Implementation choices (not spelled out above):

- Triggers are `match.created` (one job per member), `message.sent` and `swipe.superLiked`. A Super Like that completed a match sends only `new_match`.
- The NTF-4 caps are applied when the Super Like is queued (Redis); every quiet rule is applied when the job runs. Block checks go through `BLOCK_CHECKER`.
- `data` is `{ type, matchId?, conversationId?, url }`; `url` is the deep link of the Types table. Android channel ids: `matches` (match, super like) and `messages`.
- Collapsing (NTF-3) uses Expo `collapseId` = conversation id plus a 60 s counter that switches the text to "{firstName} sent {n} messages".
- Sign-out, revoking one session, sign-out everywhere, account deletion and purge delete tokens (auth emits `auth.signedOut` / `auth.signedOutEverywhere`). `DeviceNotRegistered` (ticket or receipt, receipts read 15 minutes after sending) sets `disabledAt`, which stops sends until the app registers again; a daily job deletes rows not seen for 90 days.
- Failed sends are retried by the queue (3 attempts, exponential backoff).

## Mobile app

Code: `apps/mobile/src/features/notifications`, settings screen `app/settings/notifications.tsx`
(Profile → Settings → Notifications), link rewriting `app/+native-intent.tsx`.

| Rule | Value |
|---|---|
| NTF-19 | Pre-prompt (NTF-11): a full-screen explainer shown once per install, the first time a member who finished onboarding lands on Discover while the OS has not been asked. "Turn on notifications" opens the OS prompt; "Not now" closes it. Each outcome sends `push_permission_result` (`granted`, `denied`, `skipped`). |
| NTF-20 | Registration (NTF-7): with the permission granted, the app sends `getExpoPushTokenAsync({ projectId })` (EAS project id from `extra.eas.projectId`, env `EAS_PROJECT_ID`) with its device id on start, on sign-in, on a token change and when it returns to the foreground (which also refreshes `lastSeenAt`). Simulators and builds without a project id skip push. |
| NTF-21 | Sign-out on this device calls `unregisterPushToken` before the session is revoked, clears the badge and dismisses delivered notifications. |
| NTF-22 | Android channels `matches` and `messages` (high importance, names in the app language) are created at start, before any prompt. |
| NTF-23 | In the foreground a push is shown as a banner, except a message push for the conversation on screen, which shows nothing (NTF-2 is the server side of this). |
| NTF-24 | Tapping a push opens `data.url` (falling back to the ids, then to Discover); a `heartflint://` link opened from another app goes to the same targets. `matches/<id>` opens the match profile, `chats/<id>` the conversation, `discover` the Discover tab. Signed out, in consent or in onboarding, the target is kept and opened once the member reaches the tabs (NTF-17). |
| NTF-25 | The badge is cleared when the Chat tab is shown. |
| NTF-26 | Settings shows the three toggles (NTF-13), saved at once and switched back if the save fails. When the OS permission is denied a banner offers "Open settings"; when it was never asked, "Turn on". |

## Acceptance

1. A mutual like sends `new_match` to both members exactly once each (P5.4); with `newMatch` off for one, only the other receives it.
2. A message to a blocked member sends no push.
3. Three messages in 30 s produce one collapsed notification.
4. A push for a conversation the recipient is actively viewing is not sent.
5. After sign-out on device X, no push reaches X; device Y still receives.
6. An Expo `DeviceNotRegistered` receipt deletes the token.
