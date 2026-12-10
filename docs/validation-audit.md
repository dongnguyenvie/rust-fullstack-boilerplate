# Request validation audit

Every place a handler or use case checks request input by hand, module by module, so each module can
move to the declarative rules of ENG-604 (`apps/specs/specs/boilerplate/engineering.md`; how to
write them: [`code-standards.md`](code-standards.md) *Request validation*). Taken on 2026-12-11 from
`wave/dx-validation` by grepping `apps/rust-api/crates/modules/*/src` for the hand-written
helpers (`invalid`, `check_len`, `check_max`, `check_uuid`, `check_email`, `check_first`,
`len_between`, `uuid_error`, `validated`, `FieldError::new`, `AppError::validation`,
`validate::*`, `ids::valid`) and for length and emptiness tests in `app/` and `domain/`, then read
call by call. Paths are relative to `apps/rust-api/crates/modules/`; line numbers are those of that
commit, so look for the code if a file has moved since.

## How to read it

- **Where**: the first line of the check. **Field**: the `location` the 422 names today (the wire
  name). **Rule → declaration**: the `ValidationRule` code the field gets and the `#[validate]` that
  replaces the check (`rule::uuid` is `custom(function = "rb_kernel_core::validate::rule::uuid")`).
  **Today**: the helper that does it now.
- A migrated module deletes its `invalid` / `check_*` helpers in `http/schemas.rs` once nothing calls
  them, and lists `rb_kernel_http::ValidationFailed` in the `responses` of every operation with rules.
- Behaviour that changes on purpose when a module migrates: every broken rule is reported at once
  (most handlers stop at the first today), members are sorted by location, each carries `code`, and
  the UUID message is `expected string to be RFC 9562 UUID` everywhere (auth, users and support say
  `RFC 4122 uuid` today). Status, `code: VALIDATION_FAILED` and `location` stay the same.
- An `Option<String>` that reads `""` as "none" (users `country`) needs a custom rule that lets the
  empty string through (users `empty_or_two`): `length(equal = 2)` would refuse it. Auth
  `requestPhoneOtp` refuses `""`, so it declares `length(equal = 2)`.

## Summary

| Module | Hand checks (rows below) | Status |
|---|---|---|
| `users` | 0 | **Migrated** (reference, this change) |
| `admin` | 25 | to do; 5 operations rate-limit first |
| `appconfig` | 0 | **Migrated**, PATCH tri-state included |
| `auth` | 0 | **Migrated**; every public sign-in operation rate-limits first |
| `chats` | 0 | **Migrated** |
| `files` | 0 | **Migrated** |
| `moderation` | 0 | **Migrated** |
| `notifications` | 0 | **Migrated**; `unsubscribeMarketingEmail` validates after its rate limit |
| `photos` | 0 | **Migrated** |
| `safety` | 0 | **Migrated** |
| `subscriptions` | 0 | **Migrated** |
| `support` | 7 (+ 2 use-case 400s, see *Inconsistencies*) | to do; `submitSupportRequest` rate-limits first |
| `realtime` | 0 | nothing to do |

### Operations that check a rate limit before the body

A limiter that counts every attempt must keep counting a malformed one: these handlers keep their
`Json` extractor and call `rb_kernel_http::validate_in("body", &body)` after the limit, like users
`restoreAccount` (`users/src/http/restore_account.rs`). All others take `Valid<…>`.

- admin: `adminSignIn` (`admin_sign_in.rs:52`), `adminRefresh` (`admin_refresh.rs:36`),
  `adminSetupTotp` (`admin_setup_totp.rs:45`), `adminConfirmTotp` (`admin_confirm_totp.rs:50`),
  `adminVerifyTotp` (`admin_verify_totp.rs:27`).
- auth: `requestEmailOtp`, `requestPhoneOtp`, `verifyEmailOtp`, `verifyPhoneOtp`,
  `signInWithApple`, `signInWithFacebook`, `signInWithGoogle`, `refreshSession`.
- notifications: `unsubscribeMarketingEmail`. support: `submitSupportRequest`.

## `users` (migrated)

Every operation with rules takes `Valid<Json<…>>`, `Valid<Query<…>>` or `Valid<Path<…>>`
(`restoreAccount`: `validate_in` after its rate limit) and lists `ValidationFailed`:
`updateOnboarding`, `requestEmailChange`, `requestPhoneChange`, `confirmEmailChange`,
`confirmPhoneChange`, `deleteAccount`, `restoreAccount` (nested `device`), `linkAppleIdentity`,
`linkFacebookIdentity`, `members` (query), `unlinkIdentity` (path). The 422 bodies are tested in
`users/src/http/validation_tests.rs`. The `invalid` helper and `ConfirmCodeInput::checked` are gone.
`rb_mod_auth_port::schemas::DeviceInputBody` now declares its rules (shared with auth).

Kept in the use cases on purpose (domain codes, see below): `INVALID_EMAIL`
(`users/src/app/request_email_change.rs:19`), `INVALID_FIRST_NAME` and `TEXT_CONTACT_INFO`
(`users/src/domain/first_name.rs:56`), `IDENTITY_IN_USE` (`users/src/app/contact_change.rs:53`,
`:100`, `:120`, `users/src/app/link_identity.rs:80`), `LAST_IDENTITY`
(`users/src/app/unlink_identity.rs:42`).

## Field rules to declare, by module

### `admin`

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `admin/src/http/admin_audit_log.rs:118` | `query.from`, `query.to` | TYPE: RFC 3339 date-time, `DateTime<Utc>` fields or a `custom` rule | `invalid` |
| `admin/src/http/admin_audit_log.rs:148` | `query.first` | RANGE: `range(min = 1, max = 100)` | `invalid` |
| `admin/src/http/admin_audit_log.rs:152` | `query.actorId` | UUID: `rule::uuid` | `check_uuid` |
| `admin/src/http/admin_audit_log.rs:156` | `query.targetUserId` | UUID: `rule::uuid` | `check_uuid` |
| `admin/src/http/admin_audit_log.rs:160` | `query.action` | LENGTH: `length(max = 100)` | `check_len` |
| `admin/src/http/admin_change_password.rs:40` | `body.currentPassword` | LENGTH: `length(min = 1, max = 256)` | `check_len` |
| `admin/src/http/admin_change_password.rs:41` | `body.newPassword` | LENGTH: `length(min = 12, max = 256)` | `check_len` |
| `admin/src/http/admin_confirm_totp.rs:30` | `body.challengeId` (`CodeBody`, also `adminVerifyTotp`) | LENGTH: `length(min = 1)` | `CodeBody::check` |
| `admin/src/http/admin_confirm_totp.rs:31` | `body.code` (`CodeBody`) | LENGTH: `length(min = 6, max = 16)` | `CodeBody::check` |
| `admin/src/http/admin_create_account.rs:61` | `body.email` | EMAIL: `rule::email` | `check_email` |
| `admin/src/http/admin_create_account.rs:62` | `body.email` | LENGTH: `length(max = 254)` | `check_len` |
| `admin/src/http/admin_disable_account.rs:48` | `path.id` | UUID: `rule::uuid` | `check_uuid` |
| `admin/src/http/admin_enable_account.rs:48` | `path.id` | UUID: `rule::uuid` | `check_uuid` |
| `admin/src/http/admin_metrics.rs:209` | `query.platform` | ENUM: a serde enum DTO (rejected by the reader, code `ENUM`) | `invalid` |
| `admin/src/http/admin_metrics.rs:224` | `query.metrics` | ENUM: a serde enum DTO (rejected by the reader, code `ENUM`) | `invalid` |
| `admin/src/http/admin_metrics.rs:233` | `query.from`, `query.to` | REQUIRED / TYPE: `NaiveDate` fields (the reader refuses) or a `custom` date rule | `invalid` |
| `admin/src/http/admin_metrics.rs:239` | `query.metrics` | LENGTH: `length(min = 1)` on the list | `invalid` |
| `admin/src/http/admin_refresh.rs:39` | `body.refreshToken` | LENGTH: `length(min = 1)` | `check_len` |
| `admin/src/http/admin_reset_totp.rs:43` | `path.id` | UUID: `rule::uuid` | `check_uuid` |
| `admin/src/http/admin_set_account_role.rs:58` | `path.id` | UUID: `rule::uuid` | `check_uuid` |
| `admin/src/http/admin_setup_totp.rs:48` | `body.challengeId` | LENGTH: `length(min = 1)` | `check_len` |
| `admin/src/http/admin_sign_in.rs:55` | `body.email` | LENGTH: `length(max = 254)` | `check_len` |
| `admin/src/http/admin_sign_in.rs:56` | `body.email` | EMAIL: `rule::email` | `check_email` |
| `admin/src/http/admin_sign_in.rs:57` | `body.password` | LENGTH: `length(min = 1, max = 256)` | `check_len` |
| `admin/src/http/admin_users.rs:191` | `query.first` | RANGE: `range(min = 1, max = 100)` | `AppError::validation` |

`adminMetrics` reads the raw query string (`admin_metrics.rs:182`, `parse_query`, repeated
`metrics` keys), so it cannot take `Valid<Query<…>>`: parse into the DTO, then
`validate_in("query", &q)`.

### `appconfig` (migrated)

| Where | Field | Rule → declaration | Today | Done |
|---|---|---|---|---|
| `appconfig/src/http/admin_publish_legal_document.rs:81` | `body.content` | LENGTH: `length(min = 1, max = 200000)` | `invalid` | ✅ |
| `appconfig/src/http/admin_publish_legal_document.rs:84` | `body.version` | PATTERN: a `custom` rule over `is_legal_version` (the use case also refuses `INVALID_VERSION`, see below) | `invalid` | ✅ |

`adminPublishLegalDocument` calls `validate_in` after its permission check, so a staff member without
the permission still gets 403 (audited) whatever the body holds. The 422 bodies are tested in
`appconfig/src/http/validation_tests.rs`.

### `auth` (migrated)

| Where | Field | Rule → declaration | Today | Done |
|---|---|---|---|---|
| `auth/src/http/accept_consent.rs:43` | `body.termsVersion` | LENGTH: `length(max = 32)` | `invalid` | ✅ |
| `auth/src/http/accept_consent.rs:46` | `body.privacyVersion` | LENGTH: `length(max = 32)` | `invalid` | ✅ |
| `auth/src/http/refresh_session.rs:43` | `body.deviceId` | UUID: `rule::uuid` | `invalid` | ✅ |
| `auth/src/http/request_email_otp.rs:46` | `body.email` | LENGTH: `length(max = 320)` | `check_max` | ✅ |
| `auth/src/http/request_phone_otp.rs:38` | `body.phone` | LENGTH: `length(max = 32)` | `check_max` | ✅ |
| `auth/src/http/request_phone_otp.rs:42` | `body.country` | LENGTH: exactly 2 when present and not empty: `custom` like users `empty_or_two` (check the empty case first); done as `length(equal = 2)`, `""` was already refused | `invalid` + `check_max` | ✅ |
| `auth/src/http/schemas.rs:141` | `body.device.*` (`DeviceInputExt::into_port`) | already declared on `rb_mod_auth_port::schemas::DeviceInputBody` (`deviceId` UUID, `deviceName` ≤ 120, `appVersion` ≤ 32): `#[validate(nested)]` on the `device` field and delete the trait | `check_uuid`, `check_max` | ✅ |
| `auth/src/http/schemas.rs:170` | `body.consent.termsVersion`, `body.consent.privacyVersion` (`ConsentInput::into_versions`) | LENGTH: `length(max = 32)`, `#[validate(nested)]` on `consent` | `check_max` | ✅ |
| `auth/src/http/schemas.rs:198` | `body.challengeId` (`VerifyOtpInput::into_parts`) | UUID: `rule::uuid` | `check_uuid` | ✅ |
| `auth/src/http/schemas.rs:199` | `body.code` (`VerifyOtpInput`) | LENGTH: `length(max = 16)` | `check_max` | ✅ |
| `auth/src/http/sign_in_with_apple.rs:54` | `body.fullName.givenName` | LENGTH: `length(max = 100)` | `check_max` | ✅ |
| `auth/src/http/sign_in_with_apple.rs:55` | `body.fullName.familyName` | LENGTH: `length(max = 100)` | `check_max` | ✅ |
| `auth/src/http/sign_in_with_apple.rs:57` | `body.authorizationCode` | LENGTH: `length(max = 512)` | `check_max` | ✅ |
| `auth/src/http/sign_in_with_facebook.rs:73` | `body.token` | LENGTH: `length(max = 4096)` | `check_max` | ✅ |
| `auth/src/http/sign_in_with_facebook.rs:74` | `body.nonce` | LENGTH: `length(max = 128)` | `check_max` | ✅ |

`acceptConsent` takes `Valid<Json<…>>`; the eight rate-limited operations call `validate_in` after
the limit. The 422 bodies are tested in `auth/src/http/validation_tests.rs`.

### `chats` (migrated)

Done: every operation below takes `Valid<…>` and lists `ValidationFailed`; the 422 bodies are
tested in `chats/src/http/validation_tests.rs`. `before`, `after` and `photoUploadId` still read `""`
as none (`empty_or_uuid` in `chats/src/http/schemas.rs`). The `invalid`, `check_uuid` and
`check_first` helpers are gone.

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `chats/src/http/conversation.rs:45` | `path.conversationId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/conversations.rs:53` | `query.first` | RANGE: `range(min = 1, max = 100)` (default `CONVERSATIONS_PAGE_SIZE`) | `check_first` (`schemas.rs:151`) |
| `chats/src/http/create_chat_photo_upload.rs:51` | `body.sizeBytes` | RANGE: `range(min = 1)` | `invalid` |
| `chats/src/http/create_conversation.rs:45` | `body.memberId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/mark_conversation_read.rs:56` | `path.conversationId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/mark_conversation_read.rs:57` | `body.messageId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/messages.rs:67` | `path.conversationId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/messages.rs:68` | `query.first` | RANGE: `range(min = 1, max = 100)` (default `MESSAGES_PAGE_SIZE`) | `check_first` (`schemas.rs:151`) |
| `chats/src/http/messages.rs:70` | `query.before` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/messages.rs:73` | `query.after` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/send_message.rs:64` | `path.conversationId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/send_message.rs:67` | `body.clientMessageId` | LENGTH: `length(min = 1, max = 64)` | `invalid` |
| `chats/src/http/send_message.rs:73` | `body.photoUploadId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/set_conversation_viewing.rs:48` | `path.conversationId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/set_typing.rs:54` | `path.conversationId` | UUID: `rule::uuid` | `check_uuid` |
| `chats/src/http/unsend_message.rs:38` | `path.messageId` | UUID: `rule::uuid` | `check_uuid` |

### `files` (migrated)

Done: `createPresignedUpload` takes `Valid<Json<…>>` and lists `ValidationFailed`; the 422 body is
tested in `files/src/http/validation_tests.rs`. The `invalid` and `folder_ok` helpers are gone.
`confirmFileUpload` has no field rule: a malformed `id` stays 404 `NOT_FOUND` (ENG-56).

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `files/src/http/create_presigned_upload.rs:91` | `body.filename` | LENGTH: `length(min = 1, max = 255)` | `invalid` |
| `files/src/http/create_presigned_upload.rs:99` | `body.folder` | PATTERN: `regex` `^[a-zA-Z0-9/_-]{1,100}$` (keep the message) | `invalid` |
| `files/src/http/create_presigned_upload.rs:106` | `body.fileSize` | RANGE: `range(min = 1, max = 20971520)` | `invalid` |
| `files/src/http/create_presigned_upload.rs:114` | `body.expiresIn` | RANGE: `range(min = 60, max = 3600)` | `invalid` |

### `moderation` (migrated)

**Migrated**: every row below is declared on its DTO and the hand check is gone (line numbers are
those before the change). The 422 bodies are tested in `moderation/src/http/validation_tests.rs`.

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `moderation/src/http/acknowledge_moderation_notice.rs:38` | `path.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_add_ban_entry.rs:50` | `body.value` | LENGTH: `length(min = 1, max = 320)` | `invalid` |
| `moderation/src/http/admin_add_ban_entry.rs:53` | `body.reason` | LENGTH: `length(max = 64)` | `invalid` |
| `moderation/src/http/admin_add_ban_entry.rs:56` | `body.note` | LENGTH: `length(max = 2000)` | `invalid` |
| `moderation/src/http/admin_appeal_queue.rs:74` | `query.first` | RANGE: `range(min = 1, max = 100)` | `invalid` |
| `moderation/src/http/admin_ban_entries.rs:61` | `query.first` | RANGE: `range(min = 1, max = 100)` | `invalid` |
| `moderation/src/http/admin_claim_queue_item.rs:31` | `body.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_decide_ban_appeal.rs:68` | `path.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_decide_ban_appeal.rs:71` | `body.note` | LENGTH: `length(max = 2000)` | `invalid` |
| `moderation/src/http/admin_dismiss_flag.rs:42` | `path.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_flag_queue.rs:73` | `query.first` | RANGE: `range(min = 1, max = 100)` | `invalid` |
| `moderation/src/http/admin_moderate_user.rs:72` | `path.userId` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_moderate_user.rs:75` | `body.reason` | LENGTH: `length(max = 64)` | `invalid` |
| `moderation/src/http/admin_moderate_user.rs:78` | `body.note` | LENGTH: `length(max = 2000)` | `invalid` |
| `moderation/src/http/admin_moderation_actions.rs:41` | `path.userId` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_release_queue_item.rs:29` | `body.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_remove_ban_entry.rs:53` | `path.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_remove_ban_entry.rs:56` | `body.note` | LENGTH: `length(max = 2000)` | `invalid` |
| `moderation/src/http/admin_report.rs:42` | `path.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_report_queue.rs:95` | `query.first` | RANGE: `range(min = 1, max = 100)` | `invalid` |
| `moderation/src/http/admin_resolve_report.rs:73` | `path.id` | UUID: `rule::uuid` | `invalid` |
| `moderation/src/http/admin_resolve_report.rs:76` | `body.note` | LENGTH: `length(max = 2000)` | `invalid` |
| `moderation/src/http/admin_resolve_report.rs:84` | `body.action.reason` | LENGTH: `length(max = 64)` | `invalid` |
| `moderation/src/http/submit_ban_appeal.rs:89` | `body.appealToken` | LENGTH: `length(min = 1, max = 200)` | `invalid` |

### `notifications` (migrated)

**Migrated**: every row below is declared on its DTO and the hand check is gone (line numbers are
those before the change). The 422 bodies are tested in `notifications/src/http/validation_tests.rs`.

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `notifications/src/http/admin_campaigns.rs:70` | `query.first` | RANGE: `range(min = 1, max = 100)` | `AppError::validation` |
| `notifications/src/http/register_push_token.rs:57` | `body.token` | LENGTH: `length(min = 1, max = 300)` (`TOKEN_MAX`) | `check_len` (local) |
| `notifications/src/http/register_push_token.rs:58` | `body.deviceId` | LENGTH: `length(min = 1, max = 200)` (`DEVICE_ID_MAX`) | `check_len` (local) |
| `notifications/src/http/schemas.rs:176` | `body.name` | LENGTH: `length(min = 1, max = 120)` | `len_between` |
| `notifications/src/http/schemas.rs:177` | `body.subjectEn` | LENGTH: `length(min = 1, max = 150)` | `len_between` |
| `notifications/src/http/schemas.rs:178` | `body.subjectVi` | LENGTH: `length(min = 1, max = 150)` | `len_between` |
| `notifications/src/http/schemas.rs:179` | `body.bodyEn` | LENGTH: `length(min = 1, max = 5000)` | `len_between` |
| `notifications/src/http/schemas.rs:180` | `body.bodyVi` | LENGTH: `length(min = 1, max = 5000)` | `len_between` |
| `notifications/src/http/schemas.rs:186` | `body.ctaUrl` | LENGTH: `length(max = 500)` | `opt` → `len_between` |
| `notifications/src/http/schemas.rs:195` | `body.previewEn`, `body.previewVi` | LENGTH: `length(max = 200)` | `opt` → `len_between` |
| `notifications/src/http/schemas.rs:199` | `body.ctaLabelEn`, `body.ctaLabelVi` | LENGTH: `length(max = 40)` | `opt` → `len_between` |
| `notifications/src/http/schemas.rs:187` | `body.ctaUrl` | URL: a `custom` fn over `is_uri` (empty allowed) | `invalid` |
| `notifications/src/http/unregister_push_token.rs:39` | `query.token` | LENGTH: `length(max = 300)` (`TOKEN_MAX`) | `AppError::validation` |
| `notifications/src/http/unsubscribe_marketing_email.rs:42` | `body.token` | LENGTH: `length(min = 1, max = 200)` (`app::TOKEN_MAX`); after the rate limit: `validate_in` | `AppError::validation` |

### `photos` (migrated)

Done: every operation below takes `Valid<…>` and lists `ValidationFailed`; the 422 bodies are
tested in `photos/src/http/validation_tests.rs`. `contentType` is a `custom` rule with code `ENUM`
rather than a serde enum, so the 422 still names `body.contentType`. The repeated ids of
`reorderPhotos` are reported through `Violations` (`unique_ids`), one per `body.ids[{i}]`. The
`invalid` and `check_uuid` helpers are gone.

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `photos/src/http/confirm_photo_upload.rs:52` | `body.uploadId` | UUID: `rule::uuid` | `check_uuid` |
| `photos/src/http/confirm_photo_upload.rs:55` | `body.width`, `body.height` | RANGE: `range(min = 1, max = 20000)` | `invalid` (loop) |
| `photos/src/http/confirm_photo_upload.rs:63` | `body.position` | RANGE: `range(min = 0, max = 8)` | `invalid` |
| `photos/src/http/create_photo_upload.rs:74` | `body.contentType` | ENUM: a serde enum DTO (rejected by the reader, code `ENUM`) | `invalid` |
| `photos/src/http/create_photo_upload.rs:81` | `body.sizeBytes` | RANGE: `range(min = 1, max = 10485760)` | `invalid` |
| `photos/src/http/delete_photo.rs:43` | `path.id` | UUID: `rule::uuid` | `check_uuid` |
| `photos/src/http/member_photos.rs:37` | `path.memberId` | UUID: `rule::uuid` | `check_uuid` |
| `photos/src/http/reorder_photos.rs:51` | `body.ids` | LENGTH: `length(max = 9)` on the list | `invalid` |
| `photos/src/http/reorder_photos.rs:56` | `body.ids[{i}]` | UNIQUE: `custom` over the list (or `Violations::check`) | `invalid` |

### `safety` (migrated)

**Migrated**: every row below is declared on its DTO and the hand check is gone (line numbers are
those before the change). The 422 bodies are tested in `safety/src/http/validation_tests.rs`.

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `safety/src/http/block_user.rs:39` | `body.userId` | UUID: `rule::uuid` | `AppError::validation` |
| `safety/src/http/report_user.rs:105` | `body.userId` | UUID: `rule::uuid` | `uuid_error` |
| `safety/src/http/report_user.rs:107` | `body.details` | LENGTH: `length(max = 500)` (`DETAILS_MAX`) | `FieldError::new` |
| `safety/src/http/report_user.rs:118` | `body.conversationId` | UUID: `rule::uuid` | `uuid_error` |

### `subscriptions` (migrated)

**Migrated**: every row below is declared on its DTO and the hand check is gone (line numbers are
those before the change). The 422 bodies are tested in `subscriptions/src/http/validation_tests.rs`.

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `subscriptions/src/http/restore_purchases.rs:78` | `body.signedTransactions` | LENGTH: `length(max = 100)` on the list (`RESTORE_LIST_MAX`) | `FieldError::new` |
| `subscriptions/src/http/restore_purchases.rs:81` | `body.purchaseTokens` | LENGTH: `length(max = 100)` on the list (`RESTORE_LIST_MAX`) | `FieldError::new` |
| `subscriptions/src/http/verify_app_store_purchase.rs:37` | `body.signedTransaction` | LENGTH: `length(min = 1, max = 20000)` | `check_len` (collects all) |
| `subscriptions/src/http/verify_play_purchase.rs:39` | `body.productId` | LENGTH: `length(min = 1, max = 200)` | `check_len` |
| `subscriptions/src/http/verify_play_purchase.rs:40` | `body.purchaseToken` | LENGTH: `length(min = 1, max = 4000)` | `check_len` |

### `support`

| Where | Field | Rule → declaration | Today |
|---|---|---|---|
| `support/src/http/admin_close_support_request.rs:58` | `body.note` | LENGTH: `length(max = 2000)` | `invalid` |
| `support/src/http/admin_support_requests.rs:69` | `query.first` | RANGE: `range(min = 1, max = 50)` | `invalid` |
| `support/src/http/create_support_screenshot_upload.rs:76` | `body.filename` | LENGTH: `length(min = 1, max = 255)` | `invalid` |
| `support/src/http/create_support_screenshot_upload.rs:82` | `body.fileSize` | RANGE: `range(min = 1, max = 5242880)` | `invalid` |
| `support/src/http/submit_support_request.rs:91` | `body.email` | LENGTH: `length(max = 254)` | `invalid` |
| `support/src/http/submit_support_request.rs:96` | `body.appVersion` | LENGTH: `length(max = 32)` | `invalid` |
| `support/src/http/submit_support_request.rs:101` | `body.attachmentFileId` | UUID: `rule::uuid` | `invalid` |

## Rules that stay in the use case

These refuse with their own domain code, which clients already map (ENG-52: existing wire values
stay). They are not field rules and are **not** migrated to `#[validate]`; a module may add the wire
bound to its DTO as well (a `length(max)` the domain also checks), but the domain answer stays.

| Where | Rule | Answer |
|---|---|---|
| `admin/src/app/create_account.rs:30` | email format | 400 `INVALID_EMAIL` |
| `admin/src/app/admin_change_password.rs:37` | password strength (`domain/mod.rs:214`, `PASSWORD_MIN_LENGTH`) | `WEAK_PASSWORD` |
| `admin/src/app/report_metrics.rs:35`, `:40` | date range (empty, future, > 366 days) | 400 `INVALID_RANGE` |
| `appconfig/src/app/update_app_config.rs:23` | versions are semver (`domain/changes.rs:40`) | 400 `INVALID_VERSION` |
| `appconfig/src/app/publish_legal_document.rs:29` | legal version format | 400 `INVALID_VERSION` |
| `auth/src/app/request_email_otp.rs:33` | email format | 400 `INVALID_EMAIL` |
| `auth/src/app/phone_countries.rs:52`..`:63` | phone parses, allowed country | 400 `INVALID_PHONE`, `PHONE_COUNTRY_NOT_ALLOWED` |
| `chats/src/app/send_message.rs:48`, `:51` | text not empty, at most `TEXT_MAX` (1000) without a photo | 400 `MESSAGE_EMPTY`, `MESSAGE_TOO_LONG` |
| `chats/src/app/create_conversation.rs:16` | not with yourself | 400 `INVALID_TARGET` |
| `moderation/src/app/submit_ban_appeal.rs:46` | message 20..2000 after trim | 400 `MESSAGE_LENGTH` |
| `moderation/src/app/resolve_report.rs:52`, `admin_add_ban_entry.rs:30`, `admin_remove_ban_entry.rs:21`, `admin_decide_ban_appeal.rs:32`, `act.rs:133` | note of at least `NOTE_MIN` (10) after trim | 400 `NOTE_REQUIRED` |
| `moderation/src/app/act.rs:96`, `:144` | target state, duration | 400 `INVALID_TARGET`, `INVALID_DURATION` |
| `notifications/src/app/register_push_token.rs:25` | token shape per platform | 400 `INVALID_PUSH_TOKEN` |
| `notifications/src/app/schedule_campaign.rs:32` | send time window | 400 `INVALID_SCHEDULE` |
| `photos/src/app/reorder_photos.rs:46`, `:51` | the order lists every photo once | 400 `INVALID_ORDER` |
| `safety/src/app/report_user.rs:42` | details required for reason `OTHER` | 400 `DETAILS_REQUIRED` |
| `safety/src/app/block_user.rs:44` | not yourself | 400 `INVALID_TARGET` |
| `support/src/app/submit_support_request.rs:35`, `:38` | email required when signed out, format | 400 `EMAIL_REQUIRED`, `INVALID_EMAIL` |
| `support/src/app/admin_close_support_request.rs:57` | note required to reply | 400 `NOTE_REQUIRED` |
| `users/…` | see *`users` (migrated)* | |

## Uniqueness and existence

Today every "already taken" is the database's unique constraint mapped to a domain 409/400 inside
the transaction, which is race-free; keep it. `Violations::unique` / `Violations::exists` are for a
new rule that has no domain code yet and wants the 422 field shape (a pre-check; the constraint
still decides).

| Where | What | Answer today |
|---|---|---|
| `admin/src/app/create_account.rs:62` | staff email (`admin_accounts_email_key`) | 409 `EMAIL_IN_USE` |
| `appconfig/src/app/publish_legal_document.rs:45` | legal document version | 400 `VERSION_EXISTS` |
| `auth/src/app/sign_in.rs:124`, `:178`, `auth/src/app/accounts.rs:177` | identity owned by another member | 409 `IDENTITY_IN_USE` |
| `users/src/app/contact_change.rs:53`, `:100`, `:120`, `users/src/app/link_identity.rs:80` | email / phone / provider identity in use | 409 `IDENTITY_IN_USE` |
| `support/src/http/submit_support_request.rs:99` + use case | the attachment exists and is the member's | 400 `INVALID_ATTACHMENT` |

## PATCH bodies (absent / null / value)

- ✅ Done: `appconfig/src/http/admin_update_app_config.rs:17`: the local `present` deserializer and
  `Option<Option<T>>` fields with `#[schema(value_type = Option<…>)]`. Move to
  `rb_kernel_http::Sometimes<T>` (`#[serde(default)]`, same `value_type`) and pass `into_patch()`
  to `SettingsChanges`; the semver check of `domain/changes.rs:40` can then also be a
  `custom(function = "rb_kernel_core::validate::rule::version")` on the four version fields (it
  answers 400 `INVALID_VERSION` today: keep that code unless the spec changes it).
- No other operation tells "left out" from "null" today; users `updateOnboarding` takes
  `firstName` as a plain optional (null = left out) and stays so.

## Inconsistencies found

- `support/src/app/submit_support_request.rs:44` and `support/src/app/admin_close_support_request.rs:51`
  answer `VALIDATION_FAILED` with status **400** and no `errors` (`message` 10..2000, `note` ≤ 2000
  after trim). Every other `VALIDATION_FAILED` is 422 with field details: move both to
  `#[validate(length(…))]` on the DTO (they trim first: a `custom` rule over the trimmed length) and
  drop the use-case check, or keep a domain code; decide in the support spec.
- `notifications/src/http/schemas.rs:175` (`CampaignContent::into_domain`) and the admin
  `CodeBody::check` stop at the first broken field; the extractor reports all of them.
- The moderation, admin, notifications and support `query.first` checks (and, before it migrated,
  `check_first` of chats) repeat the page bound of ENG-61 per module: one
  `range(min = 1, max = 100)` (50 for users `members` and support) on each query DTO.
- `ids::valid` in `app/` and `infra/` (for example `chats/src/app/provider.rs:27`,
  `photos/src/app/delete_photo.rs:42`, `safety/src/app/report_user.rs:44`,
  `moderation/src/app/admin_remove_ban_entry.rs:23`, `users/src/app/admin_directory.rs:196`) guards
  a query against a malformed id and answers `NOT_FOUND` or an empty result: defence in depth, not
  request validation. Leave them.
