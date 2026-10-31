---
title: "HF-2.4 API Go: files, app-config, support, notifications, email"
id: HF-2.4
kind: phase
plan: HF-2
status: todo
area: api
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 4
---

# HF-2.4 API Go: files, app-config, support, notifications, email

Plan: [HF-2](./plan)

## Goal

Modules `files`, `appconfig`, `support`, `notifications` and the email rendering serve the kept
operations of `app-settings.md`, `notifications.md` and the support rules of `accounts.md` /
`admin.md` over REST.

## Spec

`app-settings.md`, `notifications.md` (kept rules), support rules in `accounts.md` and `admin.md`.
Reference: `apps/api/src/modules/{files,app-config,support,notifications}/**` (cut the dating
`NotificationType`s and listeners that import chats, matches, moderation, profiles, swipes).

## Files owned

- Create: `apps/api-go/module/{files,appconfig,support,notifications}/**`,
  `apps/api-go/component/mailer/templates/` loader (+ generated HTML, gitignored),
  `packages/email/scripts/export-go-templates.*`.
- Modify: `apps/api-go/internal/app/modules.go` (append), `apps/api-go/common/apperror/codes.go`,
  `internal/enum` (add only), `packages/email` (remove `appeal-decided` and the exports of removed
  templates, add the export script and its `package.json` script), `.gitignore`.

## Steps

1. `files`: presign upload (`FileFeatureType` kept values), confirm, attach / release, orphan
   cleanup schedule; uses `component/uploadprovider`. Expose `module/files/port` for support.
2. `appconfig`: public app status (min version, maintenance), legal documents (current + by
   version); admin operations for settings and legal versions (`RequirePermission`, audit writer).
3. `support`: member create request with screenshots (files port), admin queue (list, detail,
   status, reply), mails to member and `SUPPORT_INBOX_EMAIL` through `queue`.
4. `notifications`: push tokens register / delete, delivery through `component/push` (expo,
   `EXPO_ACCESS_TOKEN`) as a queue job, notification preferences (re-typed to kept types), marketing
   consent, campaigns (admin create / schedule / send in batches by queue), unsubscribe link
   (`MARKETING_UNSUBSCRIBE_SECRET`), SES/SNS webhook (`EMAIL_WEBHOOK_SECRET`, `SES_SNS_TOPIC_ARNS`)
   into email suppression.
5. Email: a `packages/email` script renders every kept React Email template to HTML (and text)
   with Go `html/template` placeholders, written to `apps/api-go/component/mailer/templates/gen/`
   (gitignored, run by `pnpm --filter @repo/email export:go`); the Go side embeds that folder and
   renders by template name + data; `component/mailer/smtp` sends (`SMTP_*`, `MAIL_FROM`,
   `MARKETING_MAIL_FROM`). Keep a fallback so `go build` works when `gen/` is empty (a `.keep`
   and a clear error at send time).
6. Append the modules to `internal/app/modules.go`.

## Acceptance

- [ ] Each kept GraphQL operation of these modules has a REST operation (same `operationId` name).
- [ ] Sending a mail needs only `mailer.Send(ctx, template, to, data)`.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*.
- [ ] `pnpm --filter @repo/email check-types`. No tests, DB or server.

## Notes

## Log
