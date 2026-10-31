---
title: "HF-2.4 API Go: files, app-config, support, notifications, email"
id: HF-2.4
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-4
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 4
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.4 API Go: files, app-config, support, notifications, email

Plan: [HF-2](./plan)

## Goal

Modules `files`, `appconfig`, `support`, `notifications` and the email rendering serve all the
operations of `app-settings.md`, `notifications.md` and the support rules of `accounts.md` /
`admin.md` over REST.

## Spec

`app-settings.md`, `notifications.md` (all rules), support rules in `accounts.md` and `admin.md`.
Reference: `REF/src/modules/{files,app-config,support,notifications}/**` (every
`NotificationType`; the listeners on chats / matches / moderation / profiles / swipes events subscribe
to the `pubsub` topics those HF-3 modules publish: declare the topics and payloads you consume in
`notifications/model/events_in.go` from the NestJS `*.events.ts`, HF-3 publishes the same names).

## Files owned

- Create: `apps/api/module/{files,appconfig,support,notifications}/**`,
  `apps/api/component/mailer/templates/` loader (+ generated HTML, gitignored),
  `packages/email/scripts/export-go-templates.*`.
- Modify: `apps/api/internal/app/modules.go` (append), `apps/api/common/apperror/codes.go`,
  `internal/enum` (add only), `packages/email` (add the export script and its `package.json` script; every template), `.gitignore`.

## Steps

1. `files`: presign upload (every `FileFeatureType`), confirm, attach / release, orphan
   cleanup schedule; uses `component/uploadprovider`. Expose `module/files/port` for support.
2. `appconfig`: public app status (min version, maintenance), legal documents (current + by
   version); admin operations for settings and legal versions (`RequirePermission`, audit writer).
3. `support`: member create request with screenshots (files port), admin queue (list, detail,
   status, reply), mails to member and `SUPPORT_INBOX_EMAIL` through `queue`.
4. `notifications`: push tokens register / delete, delivery through `component/push` (expo,
   `EXPO_ACCESS_TOKEN`) as a queue job, notification preferences (every type), marketing
   consent, campaigns (admin create / schedule / send in batches by queue), unsubscribe link
   (`MARKETING_UNSUBSCRIBE_SECRET`), SES/SNS webhook (`EMAIL_WEBHOOK_SECRET`, `SES_SNS_TOPIC_ARNS`)
   into email suppression.
5. Email: a `packages/email` script renders every React Email template to HTML (and text)
   with Go `html/template` placeholders, written to `apps/api/component/mailer/templates/gen/`
   (gitignored, run by `pnpm --filter @repo/email export:go`); the Go side embeds that folder and
   renders by template name + data; `component/mailer/smtp` sends (`SMTP_*`, `MAIL_FROM`,
   `MARKETING_MAIL_FROM`). Keep a fallback so `go build` works when `gen/` is empty (a `.keep`
   and a clear error at send time).
6. Append the modules to `internal/app/modules.go`.

## Acceptance

- [ ] Each GraphQL operation of these modules has a REST operation (same `operationId` name).
- [ ] Sending a mail needs only `mailer.Send(ctx, template, to, data)`.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*.
- [ ] `pnpm --filter @repo/email check-types`. No tests, DB or server.

## Notes

- Operations (REST, same names as the GraphQL ones): files `createPresignedUpload`, `confirmFileUpload`;
  appconfig `appStatus`, `legalDocument`, `legalDocumentVersions`, `adminAppConfig`,
  `adminUpdateAppConfig`, `adminPublishLegalDocument`; support `submitSupportRequest`,
  `createSupportScreenshotUpload`, `confirmSupportScreenshotUpload`, `adminSupportRequests`,
  `adminSupportRequest` (new, the detail), `adminCloseSupportRequest`; notifications
  `registerPushToken`, `unregisterPushToken`, `notificationPreferences`,
  `updateNotificationPreferences`, `marketingEmailConsent`, `setMarketingEmailOptIn`,
  `unsubscribeMarketingEmail` and the nine `admin*Campaign*` operations. Webhooks (`POST
  /v1/email/unsubscribe`, `/v1/email/events`, `/v1/email/events/ses`) are plain Gin routes outside
  the OpenAPI document, as in NestJS.
- **Push gate**: the quiet rules of a push read members, blocks, matches, chats, calls, swipes and
  verification. `module/notifications/port.PushGate` is the contract; `internal/app/noop.go`
  wires `noopPushGate` (skips every push) with `TODO(HF-3)`: the HF-3 phases that own that data
  implement it. Events are consumed from the pubsub topics of `notifications/model/events_in.go`
  (the NestJS names); HF-3 / HF-2.3 publish them as JSON with camelCase fields.
- **Maintenance / upgrade gate** (APP-25, APP-26): `appconfig.Module.Gate(api)` is a huma
  middleware for every operation; it is not installed yet (it needs `v1.UseMiddleware` in
  `internal/app/http.go`, not owned here).
- `component/push` `Message` has no `channelId`, `priority`, `ttl`, `collapseId`, and `Sender` has
  no receipts call, so the Android channels, the ringing priority (CHA-116) and the NTF-3 collapse
  id are not sent and `notifications.receipts` only logs; add them to `component/push` (HF-2.1).
- `submitSupportRequest` is open to anonymous callers: the Bearer token, when present, is parsed
  with `Tokens.Parse` (no session check) because `middleware` has no optional member guard.
- Storage reads `users`, `photos` and `admin_accounts` rows directly (member locale / email /
  status, campaign audience, test-send address) until HF-2.3 / HF-2.5 expose ports.
- The NTF-4 per-day super like cap counts a UTC day, not the receiver's time zone (ENG-89).
- `go.mod`: `github.com/jackc/pgx/v5` is now imported directly (`pgconn`); `go mod tidy` drops
  its `// indirect`.
- Email: `pnpm --filter @repo/email build && pnpm --filter @repo/email export:go` writes
  `apps/api/component/mailer/templates/gen/` (folders without `-`, one file set per locale /
  audience / outcome variant, `manifest.json`). `templates.Mailer.Send(ctx, template, to, data)`
  renders by name and the variant keys in `data` (`locale`, `audience`, `outcome`, `sanction`, CTA
  presence); HTML values go through `esc`. Without `gen/` sending fails with `ErrNotGenerated`.
  Optional props of the inbox mail render empty rows instead of being hidden.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-4)
- 2026-10-31 in-progress → done (task/hf-2-4): files, appconfig, support, notifications (push, consent, campaigns, webhooks) over REST; Go mail template renderer + packages/email export:go
