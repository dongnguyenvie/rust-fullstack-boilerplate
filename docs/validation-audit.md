# Request validation audit

**Complete** (checked on 2026-12-11): every module takes its request rules from the DTO
(ENG-604, `apps/specs/specs/boilerplate/engineering.md`; how to write them:
[`code-standards.md`](code-standards.md) *Request validation*). No handler checks a field by hand.
What is listed below stays outside `#[validate]` on purpose.

| Module | Status | 422 bodies tested in |
|---|---|---|
| `admin` | Migrated | `admin/src/http/validation_tests.rs` |
| `appconfig` | Migrated | `appconfig/src/http/validation_tests.rs` |
| `auth` | Migrated | `auth/src/http/validation_tests.rs` |
| `chats` | Migrated | `chats/src/http/validation_tests.rs` |
| `files` | Migrated | `files/src/http/validation_tests.rs` |
| `moderation` | Migrated | `moderation/src/http/validation_tests.rs` |
| `notifications` | Migrated | `notifications/src/http/validation_tests.rs` |
| `photos` | Migrated | `photos/src/http/validation_tests.rs` |
| `safety` | Migrated | `safety/src/http/validation_tests.rs` |
| `subscriptions` | Migrated | `subscriptions/src/http/validation_tests.rs` |
| `support` | Migrated | `support/src/http/validation_tests.rs` |
| `users` | Migrated | `users/src/http/validation_tests.rs` |
| `realtime` | No request rules | |

Paths are relative to `apps/rust-api/crates/modules/`.

## What runs before the rules

### Rate limit

A limiter that counts every attempt must keep counting a malformed one: these handlers keep their
`Json` extractor and call `rb_kernel_http::validate_in("body", &body)` after the limit, like users
`restoreAccount`.

- admin: `adminSignIn`, `adminRefresh`, `adminSetupTotp`, `adminConfirmTotp`, `adminVerifyTotp`.
- auth: `requestEmailOtp`, `requestPhoneOtp`, `verifyEmailOtp`, `verifyPhoneOtp`,
  `signInWithApple`, `signInWithFacebook`, `signInWithGoogle`, `refreshSession`.
- notifications: `unsubscribeMarketingEmail`. support: `submitSupportRequest`.

### Staff permission

A staff operation with a permission checks it first and calls `validate_in` after, so staff without
it get 403 whatever rule their input breaks (`http/permission_tests.rs` in `admin`, `moderation`,
`notifications` and `support`; `appconfig/src/http/validation_tests.rs`). The operations without a
permission are the ones ENG-71 names: `adminSignOut`, `adminMe`, `adminChangePassword`,
`adminModerationQueueCounts` and `adminReleaseQueueItem` (it only drops the caller's own claim).

An input that does not deserialise (wrong type, unknown enum value, missing or unknown field) is
refused by the extractor, 422, before the handler and so before the permission check. Only
`adminMetrics` reads its query after the check.

## Behaviour to know

- `body.email` of `adminSignIn` and `adminCreateAccount` declares `staff_email`, not `rule::email`:
  surrounding white space passes, and `INVALID_EMAIL` stays the use case's answer.
- `adminMetrics`: an unknown `platform` or metric is `ENUM`, a missing `from` / `to` is `REQUIRED`;
  a date that does not parse stays 400 `INVALID_RANGE`. A repeated query key is refused.
- An `Option<String>` that reads `""` as "none" (users `country`; chats `before`, `after`,
  `photoUploadId`) needs a custom rule that lets the empty string through.
- `confirmFileUpload` has no field rule: a malformed `id` is 404 `NOT_FOUND` (ENG-56).
- A PATCH field that tells "left out" from "null" is `rb_kernel_http::Sometimes<T>`; only
  `adminUpdateAppConfig` has such fields.

## Rules that stay in the use case

These refuse with their own domain code, which clients already map (ENG-52: existing wire values
stay). They are not field rules and are **not** migrated to `#[validate]`; a module may add the wire
bound to its DTO as well (a `length(max)` the domain also checks), but the domain answer stays.

| Where | Rule | Answer |
|---|---|---|
| `admin/src/app/create_account.rs` | email format | 400 `INVALID_EMAIL` |
| `admin/src/app/admin_change_password.rs` | password strength (`domain/mod.rs`, `PASSWORD_MIN_LENGTH`) | `WEAK_PASSWORD` |
| `admin/src/app/report_metrics.rs` | date range (empty, future, > 366 days) | 400 `INVALID_RANGE` |
| `appconfig/src/app/update_app_config.rs` | versions are semver (`domain/changes.rs`) | 400 `INVALID_VERSION` |
| `appconfig/src/app/publish_legal_document.rs` | legal version format | 400 `INVALID_VERSION` |
| `auth/src/app/request_email_otp.rs` | email format | 400 `INVALID_EMAIL` |
| `auth/src/app/phone_countries.rs` | phone parses, allowed country | 400 `INVALID_PHONE`, `PHONE_COUNTRY_NOT_ALLOWED` |
| `chats/src/app/send_message.rs` | text not empty, at most `TEXT_MAX` (1000) without a photo | 400 `MESSAGE_EMPTY`, `MESSAGE_TOO_LONG` |
| `chats/src/app/create_conversation.rs` | not with yourself | 400 `INVALID_TARGET` |
| `moderation/src/app/submit_ban_appeal.rs` | message 20..2000 after trim | 400 `MESSAGE_LENGTH` |
| `moderation/src/app/resolve_report.rs`, `admin_add_ban_entry.rs`, `admin_remove_ban_entry.rs`, `admin_decide_ban_appeal.rs`, `act.rs` | note of at least `NOTE_MIN` (10) after trim | 400 `NOTE_REQUIRED` |
| `moderation/src/app/act.rs` | target state, duration | 400 `INVALID_TARGET`, `INVALID_DURATION` |
| `notifications/src/app/register_push_token.rs` | token shape per platform | 400 `INVALID_PUSH_TOKEN` |
| `notifications/src/app/schedule_campaign.rs` | send time window | 400 `INVALID_SCHEDULE` |
| `photos/src/app/reorder_photos.rs` | the order lists every photo once | 400 `INVALID_ORDER` |
| `safety/src/app/report_user.rs` | details required for reason `OTHER` | 400 `DETAILS_REQUIRED` |
| `safety/src/app/block_user.rs` | not yourself | 400 `INVALID_TARGET` |
| `support/src/app/submit_support_request.rs` | email required when signed out, format | 400 `EMAIL_REQUIRED`, `INVALID_EMAIL` |
| `support/src/app/admin_close_support_request.rs` | note required to reply | 400 `NOTE_REQUIRED` |
| `users/src/app/request_email_change.rs` | email format | `INVALID_EMAIL` |
| `users/src/domain/first_name.rs` | first name, no contact details | `INVALID_FIRST_NAME`, `TEXT_CONTACT_INFO` |
| `users/src/app/unlink_identity.rs` | keep one sign-in identity | `LAST_IDENTITY` |

## Uniqueness and existence

Every "already taken" is the database's unique constraint mapped to a domain 409/400 inside
the transaction, which is race-free; keep it. `Violations::unique` / `Violations::exists` are for a
new rule that has no domain code yet and wants the 422 field shape (a pre-check; the constraint
still decides).

| Where | What | Answer |
|---|---|---|
| `admin/src/app/create_account.rs` | staff email (`admin_accounts_email_key`) | 409 `EMAIL_IN_USE` |
| `appconfig/src/app/publish_legal_document.rs` | legal document version | 400 `VERSION_EXISTS` |
| `auth/src/app/sign_in.rs`, `auth/src/app/accounts.rs` | identity owned by another member | 409 `IDENTITY_IN_USE` |
| `users/src/app/contact_change.rs`, `users/src/app/link_identity.rs` | email / phone / provider identity in use | 409 `IDENTITY_IN_USE` |
| `support/src/http/submit_support_request.rs` + use case | the attachment exists and is the member's | 400 `INVALID_ATTACHMENT` |

## Id guards below the handlers

- `ids::valid` in `app/` and `infra/` (for example `chats/src/app/provider.rs`,
  `photos/src/app/delete_photo.rs`, `safety/src/app/report_user.rs`,
  `moderation/src/app/admin_remove_ban_entry.rs`, `users/src/app/admin_directory.rs`) guards
  a query against a malformed id and answers `NOT_FOUND` or an empty result: defence in depth, not
  request validation. Leave them.
