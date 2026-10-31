---
title: Chat
description: One conversation per match — text, photo, GIF and voice messages, unsend, opt-in video calls, realtime delivery over WebSocket, read receipts, typing indicator, unread counts, ordering, closing rules and rate limits.
order: 20
prefixes: [CHA]
covers: 'Conversations, text and photo messages, realtime, read receipts, typing, unread, closing, icebreakers, "Are you sure?", GIFs, voice notes, unsend, video call, rate limits'
---

# Chat

Principles P2, P3 and P4 ([Boilerplate](/specs/boilerplate/_index)) govern this whole
document. Phase: 🟢 MVP.

## Conversation

| Rule | Value |
|---|---|
| CHA-1 | Exactly one conversation per match (unique on `match_id`). It is opened by the `matches.created` listener right after the match commits, or on demand when a client first reads the match's `conversationId`, whichever comes first. No match → no conversation. |
| CHA-2 | A conversation has exactly the two matched members as participants (P4.1). Nobody else can read or write it; moderators see only the evidence attached to a report ([Moderation](/specs/boilerplate/moderation)). |
| CHA-3 | A new conversation is empty. It appears in the **new matches** strip of the match list until the first message is sent, then moves to the conversation list. |
| CHA-4 | A conversation is `open` or `closed`. A `closed` one is unreachable for both members (CHA-24 to CHA-29). |

## Messages

| Rule | Value |
|---|---|
| CHA-5 | Message types: `text`, `photo`, `gif` (CHA-70), `voice` (CHA-80) and `call` (the call log, CHA-114, written by the server only). One type per message; photo, GIF and voice messages have no caption. |
| CHA-6 | Text: 1–1000 characters after trimming leading/trailing whitespace. Empty or whitespace-only is rejected with `MESSAGE_EMPTY`; longer than 1000 with `MESSAGE_TOO_LONG`. |
| CHA-7 | Photo: JPEG, PNG or HEIC (HEIC converted to JPEG on upload); max 10 MB before processing; longer edge resized to max 1600 px; EXIF (including GPS) stripped. Other types are rejected with `PHOTO_UNSUPPORTED`. |
| CHA-8 | One photo per message. Chat photos go through the same automatic NSFW screening as profile photos ([Moderation](/specs/boilerplate/moderation#photo-pipeline)); the recipient sees the message only after the screening result is `approved` or `needs_review` is resolved. While pending, the sender sees it as `sending`. A rejected photo is removed and the sender gets `PHOTO_REJECTED`. |
| CHA-9 | Every message has a client-generated `clientMessageId` (unique per sender, ≤ 64 characters). Sending the same `clientMessageId` again returns the existing message (idempotent retry); reusing it in another conversation is `NOT_FOUND`. |
| CHA-10 | Messages cannot be edited. The sender can unsend a message within 15 minutes (CHA-90). When a member deletes their account the match ends (ACC-60), so the conversation is unreadable for both; messages are purged under CHA-27. |
| CHA-11 | Message status for the sender: `sending` (photo awaiting screening) → `sent` → `read`. `delivered` (recipient device received it) is Later; the MVP shows `sent` until the recipient reads. |

## Realtime

| Rule | Value |
|---|---|
| CHA-12 | Transport: realtime events over the one WebSocket `/v1/realtime` (ENG-36..38), authenticated with the same JWT as HTTP. Reads and writes stay on HTTP. |
| CHA-13 | Events on the socket (envelope `{ type, data }`, ENG-38): `messageAdded` (the member's own sends included, for their other devices), `typingChanged` and `conversationRead` (read receipts of both members). There is no per-conversation subscription: the hub delivers every event to the sockets of its recipient only, and a client that watches one conversation filters by `conversationId`. A closed conversation is announced by the matches module's `matchRemoved`. Delivery checks membership again; a conversation the member cannot reach is `NOT_FOUND` on HTTP (CHA-29). |
| CHA-14 | Events fan out through the `pubsub` component (a shared driver across instances) so any API instance can serve any socket. |
| CHA-15 | On reconnect the client refetches messages with `after: <last known message id>`; no event is assumed to be delivered. The server never relies on the socket for correctness. |
| CHA-16 | When the recipient has no live viewing of the conversation, a push is sent ([Notifications](/specs/boilerplate/notifications)). A client viewing X calls `setConversationViewing` (CHA-121); notifications read the presence through `ChatsService.isViewing` to skip the push (NTF-2). |
| CHA-121 | `setConversationViewing(input: { conversationId, viewing })` (`PUT /v1/conversations/{conversationId}/viewing`): a client with the conversation open sends `viewing: true` at once and every 30 s, and `viewing: false` on leaving. The server keeps a cache key per member and conversation with a 60 s TTL, deleted on `false`; a cache outage is logged and never fails the call. Answers `{ ok }`; `NOT_FOUND` as CHA-29. It replaces the viewing the `typingChanged` subscription implied. |
| CHA-122 | `matchConversation(input: { matchId })` (`GET /v1/matches/{id}/conversation`): the conversation of a match with its last message and my unread count, the fields of MAT-21 (`conversationId`, `lastMessage`, `lastMessageAt`, `unreadCount`); opens the conversation on demand (CHA-1). `NOT_FOUND` for a match that is not mine or has ended (CHA-29). |

## Read receipts, typing, unread

| Rule | Value |
|---|---|
| CHA-17 | `markConversationRead(input: { conversationId, messageId })` stores the reader's `lastReadMessageId`; it only moves forward. All messages up to it become `read` for the sender. |
| CHA-18 | The client calls it when the chat screen is focused and the message is visible. Read receipts cannot be turned off in the MVP. |
| CHA-19 | Typing: `setTyping(input: { conversationId, isTyping })` is throttled to one call per 3 s on the client; the server expires the typing state after 5 s without a refresh and never persists it. Typing is not sent when the other side is blocked or the conversation is closed. |
| CHA-20 | Unread count per conversation = messages from the other member with id > `lastReadMessageId`. The app badge = sum over open conversations, capped at display `99+`. Closed conversations count as 0. |

## List

| Rule | Value |
|---|---|
| CHA-21 | Conversation list is ordered by `lastMessageAt` descending; conversations without messages are excluded (they live in the new-matches strip). Ties break by conversation id descending. |
| CHA-22 | Each row: other member's first photo and first name, last message preview (`📷 Photo`, `GIF`, `🎤 Voice message`, or `Message unsent` in italics), time, unread count. |
| CHA-22a | Mobile look (Ember & Plum, mockup section 05): the conversation header shows the photo, first name and a green "Recently active" line when the member is (DIS-81), then the round video call button (CHA-100) and the menu. My bubbles use the plum gradient, theirs a bordered surface; "Seen" sits under my newest read message; typing is three dots in their bubble. The composer has round GIF and photo buttons, a pill text field and a brand-gradient send button (the mic while empty, CHA-85). The call screen (CHA-118) sits on a plum night gradient. |
| CHA-23 | Cursor-based pagination, 30 rows per page. Messages: newest first, 50 per page. |

## Closing

| Rule | Value |
|---|---|
| CHA-24 | **Unmatch** by either side closes the conversation (MAT-30, P4.3). It vanishes from both lists; the other member gets the generic `matches:removed` event and nothing else (P3.1, P3.2). |
| CHA-25 | **Block** (either direction), ban, and account deletion close the conversation the same way (P2.3, MAT-33); the other member cannot tell the reason. A block cannot be undone in the MVP (P2.6), so a blocked pair never regains the conversation. |
| CHA-26 | **Report** also blocks, so CHA-25 applies. |
| CHA-27 | Closed conversations and their messages are kept for 180 days for moderation evidence (P4.3, MAT-34), then hard-deleted. They are unreadable to both members throughout. Evidence snapshots attached to reports outlive this ([Safety](/specs/boilerplate/safety#report)). |
| CHA-28 | A suspended or banned member cannot sign in ([Accounts](/specs/boilerplate/accounts#member-status)), so they cannot send. A `hidden` (auto-hidden) or `paused` member keeps their matches and chats and can still read and send. |
| CHA-29 | Sending, reading or setting presence on a closed or non-existent conversation, or one the caller is not part of, fails with `NOT_FOUND` whatever the cause (P3.4, P4.2), so the reason is never revealed. |

## Icebreakers

Phase: 🔵 Post-MVP (NOL-77).

| Rule | Value |
|---|---|
| CHA-50 | An **empty** conversation (no message yet, CHA-3) offers 3 suggested openers above the composer. Tapping one puts its text in the composer; nothing is sent until the member presses send, and they can edit it first. The suggestions disappear once the conversation has a message (from either side). |
| CHA-51 | Sources, in priority order: (1) an interest both members have (PRO-37), (2) a profile detail of the other member (job title, school), (3) an interest only the other member has, (4) generic openers. The set takes at most one suggestion from each of (1) and (2) before filling from the rest, at most 2 are interest-based, and no two come from the same template. |
| CHA-52 | Templates live in one catalog in `@repo/core` (`ICEBREAKERS`), each with an EN and a VI text. Interest templates are written per interest (`coffee`: "What's your go-to coffee order?"), prefixed "We both like {interest}!" when shared. Placeholders: `{name}` (other's first name), `{interest}`, `{jobTitle}`, `{school}`. A template whose placeholder has no value is skipped. Profile text is inserted as written (it already passed PRO-70..74). |
| CHA-53 | The pick is deterministic per (conversation, viewer): reopening the chat shows the same 3, and the two members usually see different ones. |
| CHA-54 | Language: the `locale` argument (the app's current UI language, `en` or `vi`), else the member's stored locale, else EN. |
| CHA-55 | Nothing about icebreakers is stored; a sent opener is an ordinary message. |

## Are you sure?

Phase: 🔵 Post-MVP (NOL-77). Applies to text messages only.

| Rule | Value |
|---|---|
| CHA-60 | Before a text message is stored, the server runs it through `OffensiveTextClassifier`. A risky text sent without `confirmed: true` is refused with `CONFIRM_REQUIRED` (nothing stored, no rate-limit slot used, the other member sees nothing). |
| CHA-61 | The composer then shows **"Are you sure?"**, body "This message may be hurtful to {name}. Messages like this can get your account reported or banned.", buttons **Edit** (closes the dialog, the text is back in the field) and **Send anyway** (resends the same `clientMessageId` with `confirmed: true`). VI: "Bạn chắc chứ?", "Tin nhắn này có thể làm {name} tổn thương. Những tin nhắn như vậy có thể khiến tài khoản của bạn bị báo cáo hoặc bị khoá.", "Sửa", "Vẫn gửi". |
| CHA-62 | Classifier: an EN / VI word and phrase list (insults, slurs, sexual harassment, threats such as "kill yourself"), matched as whole words on the lower-cased text with leetspeak (`0→o`, `1→i`, `3→e`, `4→a`, `@→a`, `$→s`) undone and repeated letters collapsed, so "fuuuck" or "b1tch" still match. Vietnamese terms are matched with their diacritics, so "lớn" never matches "lồn"; only common unaccented abbreviations (`dcm`, `vcl`, …) are listed separately, and ambiguous ones (`dm`, `cm`) are left out. |
| CHA-63 | Optional ML provider: when `OFFENSIVE_TEXT_PROVIDER=http`, the text is also posted to `OFFENSIVE_TEXT_URL` (`{ text }` → `{ score }`, 0–1, timeout 800 ms); a score ≥ `OFFENSIVE_TEXT_THRESHOLD` (default 0.8) is risky. A failed or slow call falls back to the word list alone. Default provider: `wordlist`. |
| CHA-64 | A confirmed send is a normal message: it is delivered, counted and reported like any other. A `confirmed: true` on a text the classifier does not flag changes nothing. |
| CHA-65 | **What is logged**: for each "Send anyway" on a risky text, one row in `offensive_send_confirmations` (`user_id`, `conversation_id`, `message_id`, `created_at`) and the event `chats.sentAnyway`. The text, the matched terms and the prompts that ended in **Edit** are not stored anywhere; the message itself is the only copy of what was sent and follows CHA-10 / CHA-27. Rows older than 90 days are deleted nightly and with the account purge. |
| CHA-66 | Safety flag: 5 "Send anyway" within 7 days raises the `OFFENSIVE_MESSAGES` flag (normal priority, details `{ count, windowDays }`) for the moderation queue (SAF-38). The member is not told. |

## GIFs

Phase: 🔵 Post-MVP (NOL-78).

| Rule | Value |
|---|---|
| CHA-70 | Provider: **GIPHY**, behind a `GifProvider` interface so Tenor can replace it. The API key stays on the server (`GIPHY_API_KEY`); clients only talk to the API. Without a key (dev) the `stub` provider serves a fixed set of placeholder images. |
| CHA-71 | Content rating: every provider call asks for rating `pg-13`; a GIF whose rating is anything else (`r`, unrated) is dropped from results and refused on send. |
| CHA-72 | `trendingGifs(input: { first, after })` and `searchGifs(input: { query, first, after, locale? })`: 24 per page; `after` is the opaque `pageInfo.endCursor` of the previous page, max 50. Query 1–50 characters after trimming; an empty query is the trending list. The locale (`en` / `vi`) is passed to the provider as the search language. Results are cached for 10 minutes per (query, page). Search costs one slot of a 60-per-minute per-member limit (`RATE_LIMITED`). |
| CHA-73 | Sending: `sendMessage(gifId)`. The server looks the GIF up again by id at the provider (never trusts URLs from the client), checks the rating, and stores provider, id, the animated URL, the still URL, width and height on the message. Unknown or refused id → `GIF_UNAVAILABLE`. |
| CHA-74 | GIFs need no screening (the provider rating is the filter): the recipient sees them at once. They count towards CHA-30 like any message. |
| CHA-75 | The picker shows trending on open, a search field (debounced 400 ms), a grid of stills animating in place, and the "Powered by GIPHY" attribution the provider requires. A tap sends at once. |

## Voice notes

Phase: 🔵 Post-MVP (NOL-78).

| Rule | Value |
|---|---|
| CHA-80 | Length 1–60 s. Recording stops by itself at 60 s; shorter than 1 s is discarded on the device with a short "Hold the mic to record" toast (also when the mic is released before recording has started). The server accepts `durationMs` 500–61 000 (tolerance for encoder padding), else `VOICE_INVALID`. |
| CHA-81 | Format: AAC in an MP4 container (`audio/mp4`, `.m4a`), mono, 64 kbit/s, on mobile (`expo-audio`). On the web `MediaRecorder` records `audio/mp4` where the browser supports it (Safari, recent Chrome), else `audio/webm` (Opus). Accepted types: `audio/mp4`, `audio/aac`, `audio/webm`. Max 2 MB. Transcoding WebM to AAC (for older iOS players) is Later. |
| CHA-82 | Upload through `files` like a chat photo: `createChatVoiceUpload({ contentType, sizeBytes })` → private presigned PUT (feature `CHAT_VOICE`) → `sendMessage(voiceUploadId, voiceDurationMs, voiceWaveform)`. Playback through a signed URL valid 5 minutes, only in the two members' queries. |
| CHA-83 | Waveform: the client sends up to 48 amplitude samples, integers 0–100, taken from the recorder's metering (mobile) or an `AnalyserNode` (web); the server clamps values and drops extra samples. The bubble draws them as bars that fill with playback progress, next to a play/pause button and the remaining time. |
| CHA-84 | Screening: voice notes are not screened automatically (no audio classifier in the MVP); they are delivered at once and reported like any message (SAF-12 copies the audio into evidence). Max 10 voice notes per hour per member (same window shape as CHA-31). |
| CHA-85 | Recording needs the microphone permission, asked on the first press. Mobile: press and hold the mic button to record, release to send, slide left to cancel. Web: click to start, click send or cancel. Only one voice note plays at a time. A voice note whose message was fetched more than 4 minutes ago refetches the message (and so a fresh signed URL, CHA-82) before it plays, so a chat left open past 5 minutes still plays. |

## Unsend

Phase: 🔵 Post-MVP (NOL-78).

| Rule | Value |
|---|---|
| CHA-90 | The sender can unsend their own message within **15 minutes** of `createdAt` with `unsendMessage(messageId)`. Later → `UNSEND_EXPIRED`. Someone else's message or an unreachable conversation → `NOT_FOUND` (CHA-29). Unsending twice returns the same result. |
| CHA-91 | For both members the message becomes a placeholder: kind kept, content gone (`text`, `photoUrl`, `gif`, `voice*` all null), `unsentAt` set. The clients show "Message unsent" in italics in place of the bubble, on both sides. It no longer counts as unread (CHA-20); as the last message it previews as `Message unsent`. A photo still waiting for screening is dropped from the screening (its result is ignored). |
| CHA-92 | Event: `messageUnsent` delivers the placeholder message to both members (same delivery as `messageAdded`, CHA-13). Clients replace the bubble by id; a client that missed it sees the placeholder on the next refetch (CHA-15). A push already delivered is not recalled. |
| CHA-93 | **Evidence retention**: unsending hides the content from members only. The row, its text and its file stay in the database for **180 days** after `unsentAt`, readable only by the report evidence snapshot (SAF-12, SAF-34), which copies them like any message (and marks them `unsentAt`). After 180 days a nightly job scrubs the content (text, GIF data, waveform cleared; photo / voice file released); the CHA-27 purge removes everything when the conversation closes for good. The member's data export (ACC) does not include unsent messages. |
| CHA-94 | Unsend is offered from the message's long-press menu (mobile) or hover menu (web), only on own messages younger than 15 minutes (`unsendableUntil`), with a confirmation "Unsend this message? It will be removed for both of you." |

## Video call

Phase: 🔵 Post-MVP (NOL-79). Matched members can see each other live without
swapping phone numbers or another app's handle (P3, P4). Calls are video with
audio, one to one, never recorded.

### Opt-in

| Rule | Value |
|---|---|
| CHA-100 | Each member has a **Video calls** switch per conversation, **off** by default, set with `setVideoCalls(input: { conversationId, enabled })`. Calls are **unlocked** only while both members have it on. The switch lives in the chat header menu (mobile) / conversation menu (web). |
| CHA-101 | A member sees their own switch and whether the other member turned theirs on (`ChatConversation.videoCalls { mine, theirs, unlocked }`). When the other is on and I am off, the chat shows a banner "{firstName} would like to video chat" with **Turn on** and a dismiss (dismissed per conversation on the device). The call button shows only while `unlocked`. |
| CHA-102 | Turning the switch on or off is delivered live to both members through `callChanged` (`SETTINGS_CHANGED`). Turning it off while a call rings or runs ends that call (`ENDED`, reason `LOCKED`). |
| CHA-103 | A call needs an open, reachable conversation (CHA-29): closed, unmatched, blocked or a member suspended / banned → `NOT_FOUND`. A switch is stored on the conversation member, so it goes with the conversation (CHA-27); a new match starts locked again. |

### Provider

| Rule | Value |
|---|---|
| CHA-104 | Media goes through **LiveKit** (LiveKit Cloud or a self-hosted server, a managed WebRTC SFU), behind a `VideoProvider` interface so Daily or Agora can replace it. The API never relays media; it creates the room name and mints access tokens with `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET`; clients connect to `LIVEKIT_URL`. |
| CHA-105 | Room `call_<callId>`, at most 2 participants. A token is for one member and one room: identity = member id, grants join + publish camera and microphone + subscribe, no data channel, no screen share, no recording / egress. Token lifetime **2 minutes** (it is only needed to join; a rejoin asks for a fresh one with `joinCall`). |
| CHA-106 | Without `LIVEKIT_URL` (dev) the `stub` provider is used: tokens are `stub`, `url` is null, and the clients run the whole flow (ringing, answer, controls, end, call log) showing only the local camera preview. |
| CHA-107 | Video up to 720p with simulcast, camera on and microphone on when the call connects. **Background blur** on the web through LiveKit's track processor where the browser supports it; on mobile it is ⏳ Later (not available in the React Native SDK). |

### Lifecycle

| Rule | Value |
|---|---|
| CHA-108 | States: `RINGING` → `ONGOING` → `ENDED`; or from `RINGING` to `DECLINED` (callee), `CANCELLED` (caller hung up first), `MISSED` (no answer in time) or `ENDED` (CHA-102, CHA-115). `ENDED`, `DECLINED`, `CANCELLED` and `MISSED` are final. |
| CHA-109 | `startCall(input: { conversationId })` (caller): `CALLS_LOCKED` unless unlocked (CHA-100); `CALL_BUSY` when either member already has a `RINGING` or `ONGOING` call (any conversation; the other member is not told which); `RATE_LIMITED` above **10 starts per hour per member** or **5 per hour in one conversation**. Returns the call with the caller's join (`{ url, token, room }`); the caller connects at once and waits in the room. |
| CHA-110 | **Ringing** lasts **30 s**. The callee gets a `RINGING` event on every signed-in client and the `incoming_call` push (CHA-116). No answer in 30 s → `MISSED` (a delayed job; a client that still shows the ringing screen drops it on the event or on its own 30 s timer). |
| CHA-111 | `answerCall(callId)` (callee, while `RINGING`) → `ONGOING` with `answeredAt`, returns the callee's join. The first device to answer wins; the others stop ringing on the `ACCEPTED` event. `declineCall(callId)` (callee, while `RINGING`) → `DECLINED`. Acting on a call that already left `RINGING` returns it unchanged (idempotent, no error). |
| CHA-112 | `endCall(callId)` (either member): while `RINGING` by the caller → `CANCELLED`, by the callee → `DECLINED`; while `ONGOING` → `ENDED` with `durationS` = `endedAt - answeredAt`. The provider room is closed (stub: nothing to do). Final calls return unchanged. |
| CHA-113 | **Liveness**: while `ONGOING`, each client calls `keepCallAlive(callId)` every **20 s**. A call whose members both went **60 s** without one is ended with `endedAt` = the last keep-alive (reason `DROPPED`), checked when either member starts or reads a call. A hard cap of **2 h** ends any call (reason `TIME_LIMIT`). A provider webhook (`room_finished`) is ⏳ Later. A client whose connection to the provider drops for more than 20 s ends the call itself. |
| CHA-114 | **Call log**: a final call adds one message of kind `CALL` to the conversation, sent by the caller, carrying `call { id, status, durationS }`. The chat shows it as a centred row: "Video call · 12:34", "Missed video call" (the caller reads "No answer"), "Declined video call" or "Cancelled video call", with the time. It moves the conversation to the top like any message (CHA-22), previews as "📹 Video call" / "📹 Missed video call" ("📹 No answer" for the caller), and counts as unread for the callee (CHA-20). It is never unsendable, never screened, and does not count towards CHA-30. It reaches both members through `messageAdded`. |
| CHA-115 | **Safety**: unmatch, block, report, ban, suspension or deletion during a call ends it at once for both (`ENDED`, reason `UNAVAILABLE`) and closes the room; the other member sees only "Call ended" (P3.1). The **Report** and **End** buttons are always visible on the call screen. Report ends the call first (camera and microphone stop), then opens the report flow (SAF-44) with `context: CHAT` and the conversation id; the filed report blocks (SAF-10). Evidence (SAF-12) holds the call log messages, never audio or video. Nothing is recorded. |

### Notifications

| Rule | Value |
|---|---|
| CHA-116 | `incoming_call` push to the callee ([Notifications](/specs/boilerplate/notifications) Types): title "{firstName}", body "Incoming video call", high priority, sound, expiry 30 s, Android channel `calls` (max importance), iOS `time-sensitive`, deep link `boilerplate://calls/{callId}`. Sent unless the callee turned `newMessage` off; it is skipped when the call already left `RINGING` by the time the job runs. Native ringing (CallKit / VoIP push, Android full-screen intent through `react-native-callkeep`) is ⏳ Later: it needs VoIP push credentials Expo push does not carry. |
| CHA-117 | `missed_call` push to the callee when a call ends `MISSED`: title "{firstName}", body "Missed video call", deep link to the chat, same toggle. |

### Clients

| Rule | Value |
|---|---|
| CHA-118 | The socket stays open while signed in and carries `callChanged` with `messageAdded` (CHA-41). `RINGING` for me as callee opens the **incoming call** screen (mobile: full screen; web: a dialog over any `/app` page): the caller's first photo and first name, "Incoming video call", **Decline** and **Accept**, vibration on mobile. Opening the app from the push, or returning to the foreground, reads `activeCall` and shows the same screen while it still rings. |
| CHA-119 | **Call screen**: the other member full screen, my preview in a corner; controls microphone on / off, camera on / off, flip camera (mobile), background blur (web, where supported), **End** and **Report** (CHA-115), always visible. While the caller waits: the callee's photo and "Ringing…"; on `DECLINED` "Not available right now", on `MISSED` "No answer"; then the screen closes after 2 s. A running timer shows `mm:ss` from `answeredAt`. |
| CHA-120 | Camera and microphone permissions are asked on the first start or accept. Refused → a message with a link to the OS / browser settings, and the call is ended (`endCall`). Leaving the call screen (back, closing the tab) ends the call. |

### API

| Operation | Notes |
|---|---|
| `setVideoCalls(input: { conversationId, enabled })` | CHA-100..102. Returns `SetVideoCallsOutput { videoCalls: VideoCallSettings { mine, theirs, unlocked } }`. |
| `ChatConversation.videoCalls` | CHA-101. |
| `startCall(input: { conversationId })` | CHA-109. Returns `StartCallOutput { call }` with `call.join`. |
| `answerCall(callId)` / `declineCall(callId)` / `endCall(callId)` | CHA-111, CHA-112. `answerCall` returns `Call` with `join`. |
| `joinCall(callId)` | A fresh join for a member of a `RINGING` (caller) or `ONGOING` call, e.g. after the app restarted. Otherwise `NOT_FOUND`. |
| `keepCallAlive(callId)` | CHA-113. `true`; `false` once the call is final. |
| `activeCall` | My `RINGING` or `ONGOING` call, or null. |
| `callChanged` | Realtime event, my events only: `CallChangedOutput { type: RINGING \| ACCEPTED \| DECLINED \| CANCELLED \| MISSED \| ENDED \| SETTINGS_CHANGED, conversationId, call, videoCalls }`. |

`Call { id, conversationId, callerId, calleeId, status, endReason, createdAt, answeredAt, endedAt, durationS, other (public profile), join }`;
`join` is only set on the responses of `startCall`, `answerCall` and `joinCall`. `ChatMessage.call` is set on `CALL` messages.

Error codes added by NOL-79: `CALLS_LOCKED`, `CALL_BUSY`.

Events (after commit): `chats.callRinging` (notifications sends `incoming_call`), `chats.callMissed` (`missed_call`).

## Rate limits

| Rule | Value |
|---|---|
| CHA-30 | Per member: max 30 messages per minute across all conversations, max 20 per minute in one conversation, max 1000 per day. Over the limit → `RATE_LIMITED` with `retryAfterSeconds`. |
| CHA-31 | Photos: max 10 per hour per member. |
| CHA-32 | Sending the same text (case-insensitive) to 5 different conversations within 10 minutes is flagged as spam ([Safety](/specs/boilerplate/safety#anti-spam)) and further sends are held: the sixth conversation is refused with `RATE_LIMITED` until the window passes, and a `chats.spamSuspected` event goes to safety when the fifth is reached. |

## API

| Operation | Notes |
|---|---|
| `conversations(first, after)` | CHA-21..23. Each row: `matchId`, `otherUserId`, `other` (public profile, null while not visible), `lastMessage`, `lastMessageAt`, `unreadCount`, `otherLastReadMessageId`. |
| `conversation(input: { conversationId })` | One open conversation (chat screen header). Returns `ConversationOutput { conversation }`. |
| `messages(input: { conversationId, first, before, after })` | Returns `MessagesOutput { data, pageInfo }`, newest first; `before` and `after` are message ids. `before` pages back; `after` returns the oldest page newer than a known id (CHA-15), with `hasPreviousPage` when more remain. |
| `createChatPhotoUpload(input: { contentType, sizeBytes })` | Private presigned PUT (feature `CHAT_PHOTO`); returns `CreateChatPhotoUploadOutput { uploadId, uploadUrl, expiresAt }`. |
| `createChatVoiceUpload(input: { contentType, sizeBytes })` | Private presigned PUT (feature `CHAT_VOICE`, CHA-81, CHA-82); returns `uploadId`. |
| `trendingGifs(first, offset)` / `searchGifs(query, first, offset, locale?)` | CHA-72. `{ data: [Gif { id, url, stillUrl, width, height, title }], pageInfo }`; `hasNextPage` tells whether `after: pageInfo.endCursor` has more. |
| `unsendMessage(messageId)` | CHA-90..92. Returns the placeholder message. |
| `sendMessage(input: { conversationId, clientMessageId, text?, photoUploadId?, gifId?, voiceUploadId?, voiceDurationMs?, voiceWaveform?, confirmed? })` | Exactly one of `text` / `photoUploadId` / `gifId` / `voiceUploadId`; a voice note needs `voiceDurationMs`. A risky text without `confirmed: true` fails with `CONFIRM_REQUIRED` (CHA-60). A photo message's `photoUrl` (and a voice note's `voiceUrl`) is a signed URL valid 5 minutes, only reachable through the two members' queries. A message carries `gif`, `voiceDurationMs`, `voiceWaveform`, `unsentAt` and, on own messages, `unsendableUntil`. |
| `markConversationRead(input: { conversationId, messageId })` | CHA-17. Returns `MarkConversationReadOutput { receipt }`. |
| `setTyping(input: { conversationId, isTyping })` | CHA-19. Cache key with a 5 s TTL. Returns `{ ok }`. |
| `unreadSummary { conversations, messages }` | CHA-20, for tab badges. |
| `icebreakers(input: { conversationId, locale? })` | CHA-50..54. `IcebreakersOutput { icebreakers: [{ key, text }] }`, 3 items (fewer only if the catalog runs out), `[]` once the conversation has a message. |

Every chat operation follows ENG-58..66: one `input`, an `<Op>Output` with named fields (`SendMessageOutput { message }`, `StartCallOutput { call }`, `MessageAddedOutput { message }`, `ConversationReadOutput { receipt }`). The call operations `answerCall`, `declineCall`, `endCall`, `joinCall`, `keepCallAlive` take `input: { callId }`; `unsendMessage` takes `input: { messageId }`.

The match types carry the conversation (MAT-21): `Match.conversationId`, `lastMessage`, `unreadCount`, and `SwipeMatch.conversationId` for "Send a message" (MAT-11).

Error codes added by NOL-78: `GIF_UNAVAILABLE`, `VOICE_INVALID`, `UNSEND_EXPIRED`.

Events (after commit): `chats.messageSent` (once the message is visible to the recipient: text at once, a photo when approved) with `first` set for the first message of the conversation (analytics `first_message_sent`); `chats.spamSuspected` (CHA-32); `chats.sentAnyway` (CHA-65, ids only).

Photo processing (HEIC → JPEG, resize, EXIF strip, CHA-7) runs in the moderation photo pipeline (M4) with the screening; until then the stored original is served through the signed URL only.

## Mobile app

| Rule | Value |
|---|---|
| CHA-40 | **Chat tab**: the conversation list (CHA-21, CHA-22), 30 per page, pull to refresh, refetched on tab focus. The Matches tab shows the same rows under "Messages"; a match leaves its new-matches strip once its conversation is listed (CHA-3). The tab badge is `unreadSummary.messages` (CHA-20), `99+` above 99. |
| CHA-41 | The one socket (`messageAdded` for all conversations) stays open while signed in: it moves the conversation to the top with the new preview and bumps its unread count unless that chat is on screen; a message for an unlisted conversation refetches the list and the badge. A socket reconnect or the app returning to the foreground refetches the list, the badge and the open chat (CHA-15). |
| CHA-42 | **Chat screen**: inverted list, newest at the bottom, 50 older messages per scroll-up page, day separators (Today, Yesterday, then the date). Header: the other member's first photo and first name; tapping opens their full profile. |
| CHA-43 | Sending: the bubble shows at once (dimmed) with a fresh `clientMessageId` (UUID). On failure it stays with "Not sent. Tap to retry" and a toast; a retry reuses the same `clientMessageId` (CHA-9), and a photo already uploaded is not uploaded again. Text is trimmed and capped at 1000 characters in the field (CHA-6). |
| CHA-44 | Photo: one image from the library, resized to 1600 px on the long edge and re-encoded as JPEG 0.8 on the device (EXIF dropped), then `createChatPhotoUpload` → PUT → `sendMessage`. While the PUT runs the bubble shows a progress bar over the photo; a photo awaiting screening then shows "Sending…" (CHA-8, CHA-11). Tapping a photo opens it full screen: pinch to zoom (up to 4x, around the fingers), drag while zoomed, double tap to zoom in and out; a tap while not zoomed closes it. |
| CHA-45 | Typing: `setTyping(true)` at most every 3 s while the field has text, `setTyping(false)` when it is cleared, on send and on leaving. The other side's dots hide on `isTyping: false`, on their next message, or 6 s after the last event (the server sends nothing on expiry). The client calls `setConversationViewing` only while the app is in the foreground, so a backgrounded chat does not count as viewing (CHA-16). |
| CHA-46 | Read: while the screen is focused and the app is in the foreground, the client marks read up to the newest incoming message, again on every new one (CHA-17, CHA-18). "Seen" shows under my newest sent message once the other member's `lastReadMessageId` (from the conversation, `conversationRead` or the message `status`) reaches it, and not while a send of mine is pending. |
| CHA-47 | Closed: a `NOT_FOUND` on any chat call, `matchRemoved` for its match, or my own unmatch drops the conversation from the list and leaves the chat screen with no message (CHA-24..29). |
| CHA-48 | "Send a message" on "It's a match" and on a match profile opens the match's conversation (`conversationId`, fetched with `match(id)` when the payload lacks it); the Chat tab is the fallback when the match is gone. |
| CHA-49 | Icebreakers (CHA-50) are three tappable chips in the empty-conversation view; a tap fills the composer. A `CONFIRM_REQUIRED` send drops the optimistic bubble and opens the CHA-61 dialog; **Edit** puts the text back in the field, **Send anyway** sends it again as a new bubble with the same `clientMessageId`. The web conversation does the same. |

## Acceptance

1. Two members who match can exchange text; two who do not match cannot create a conversation (API returns `NOT_FOUND`, P4.2).
2. A 1001-character message is rejected; a 1000-character one is accepted.
3. After A blocks B, B's `sendMessage` fails with `NOT_FOUND` and B's conversation list no longer shows A.
4. Replaying a `sendMessage` with the same `clientMessageId` creates one message.
5. Marking read up to message N makes the sender's messages ≤ N `read`; marking an older id afterwards changes nothing.
6. The 31st message within a minute is rejected with `RATE_LIMITED`.
7. The conversation list is ordered by latest message; a new message moves its conversation to the top.
