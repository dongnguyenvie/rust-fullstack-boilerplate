---
title: "HF-5.8 API: security of realtime, production config, uploads, store billing"
id: HF-5.8
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-8
branch: plan/hf-5
blocked_by: [HF-5.3]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 8
started: "2026-10-31"
finished: "2026-10-31"
minutes: 4
---

# HF-5.8 API: security of realtime, production config, uploads, store billing

Plan: [HF-5](./plan)

## Goal

Realtime sockets end with the session, are capped and throttled, and production refuses unsafe
providers and spoofable client IPs; public uploads and sandbox purchases are restricted.

## Spec

ENG-36, ENG-37, ENG-81 and the security rules from HF-5.1; D6.

## Files owned

- Modify: `component/realtime/hub.go` (after HF-5.3's shutdown change), `component/realtime/realtime.go`,
  `module/realtime/` (only the listener that closes sockets), `module/chats/biz/presence.go`
  (typing throttle only), `internal/config/security.go` (from HF-5.7 if merged, else create),
  `internal/config/config.go` (`TRUST_PROXY_HOPS` default), `internal/app/http.go` (`/docs`,
  `/openapi` gate), `module/files/biz/create_presigned_upload.go`, `module/files/model/file.go`,
  `component/storeverify/appstore/appstore.go`, `apps/api/.env.example`.

## Steps

1. Findings (review):
   - H2 `hub.go:89-112`, `module/realtime/transport/http/http.go:43`: auth only at upgrade; add
     `CloseUser(userID, code, reason)` and close with 4001 on the auth sign-out / session-revoked
     events and on moderation ban / suspend (subscribe through `component/events` from HF-5.6 when
     merged; until then the realtime module listens to the existing topics and the note says so);
     re-check the session on each ping.
   - L8 one token opened 2000 sockets: cap per member (4029).
   - L9 `presence.go:63-74` typing unthrottled (3.7k events/s); a dropped slow reader gets no code
     (`hub.go:216-219`): close with 4008.
   - M1 `config.go:170,175` screening / face-verify `stub` allowed in production (face stub returns
     99); `deps.go:241-243` empty `SMTP_HOST` → log mailer writes OTP codes to logs: refuse both in
     production.
   - M2 `config.go:27` `TRUST_PROXY_HOPS` default 1 → 0.
   - L4 `files/biz/create_presigned_upload.go:75-91`, `model/file.go:54`: public only for profile
     photos.
   - L5 `appstore.go:101-107`: sandbox transactions grant nothing in production unless
     `APP_STORE_ACCEPT_SANDBOX=true`.
   - L6 `internal/app/http.go:29-30`: `/docs` and `/openapi` only when not production or
     `PUBLIC_API_DOCS=true`.
2. Document the close codes in the realtime operation's description (contract text only).

## Acceptance

- [ ] Each finding above maps to a changed line.

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- H2: sockets close with 4001 through pubsub (`Hub.CloseUser`, all replicas) on `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted` and `moderation.actionTaken` (SUSPEND/BAN), read by `module/realtime/listener.go` (to move to `component/events` after HF-5.6). A single-device sign-out closes all the member's sockets (the event carries a device id, not a session id); other devices refresh and reconnect. Each ping re-validates the socket's bearer token through the member guard (`Recheck`), so a missed event or an expired token ends within 30 s.
- L8 cap 4029 per process (`REALTIME_MAX_SOCKETS_PER_MEMBER`); L9 slow reader 4008. Typing throttle in `presence.go` was already in place (one event per half TTL), no change.
- Outside "Files owned", minimal: `internal/config/production.go` (new, per run notes; refusals + `Realtime` config), one call line plus `PublicAPIDocs` / `AppStoreAcceptSandbox` fields in `config.go`, one `AcceptSandbox:` argument in `internal/app/deps.go`, `module/realtime/listener.go`.
- HF-5.10 / 5.11 clients: handle 4001 (refresh or sign out), 4008 (reconnect, refetch), 4029 (do not retry in a loop).
- Spec (ENG-37 and the production refusals) belongs to HF-5.1; docs for PUBLIC_API_DOCS, APP_STORE_ACCEPT_SANDBOX to HF-5.28.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-8)
- 2026-10-31 in-progress → done (task/hf-5-8) in 4m: Realtime close codes 4001/4008/4029 + per-ping recheck, production refusals, TRUST_PROXY_HOPS 0, public-only profile photos, sandbox gate, docs gate
