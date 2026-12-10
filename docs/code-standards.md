# Code standards

The code standards are the engineering rules in `apps/specs/specs/boilerplate/engineering.md`; this
page only says where each topic lives. Cite the rule ID in code and reviews, not this page.

| Topic | Section of engineering.md | Rules |
|---|---|---|
| Module layout, file names, import paths, components and drivers | *API module conventions*, *API structure* | ENG-350..356, ENG-470..481, ENG-569..571 |
| REST operation, payload and page names, the contract file | *REST contract and pagination* | ENG-58..66, ENG-572, ENG-573 |
| Guards and principals | *API guards* | ENG-67..72 |
| Error codes and `apperror` (problem+json) | *API errors* | ENG-51..57 |
| Request validation (rules on DTOs, the 422 body) | *Rust API* | ENG-585, ENG-604 |
| Env vars and secrets | *API configuration* | ENG-73..78 |
| Rate limits | *API rate limits* | ENG-81..83 |
| Time zones, time helpers, events, queues and schedules, enums | *API runtime conventions*, *API structure* | ENG-89..91, ENG-102..104, ENG-483..488, ENG-574 |
| Tables, columns, enum columns | *Database schema* | ENG-120..130 |
| Migrations and seed | *Migrations and seed* | ENG-400..405 |
| Go tests and HTTP tests | *API tests* | ENG-440..457, ENG-565, ENG-566 |
| Shared limits and enums on clients | *Shared contracts (web)* | ENG-240..242, ENG-320 |
| Client error handling | *Client errors (web and mobile)*, *Web errors* | ENG-95..101, ENG-360..368, ENG-300..307 |
| Web structure, stores, data access | *Web structure*, *Web data access* | ENG-380..386, ENG-410..412, ENG-458..463, ENG-430..433 |
| Web i18n, shell, tokens, UI states | *Web i18n*, *Web app shell*, *Web design tokens*, *Web UI states and formatting* | ENG-84..88, ENG-260..263, ENG-140..146 |
| Mobile structure, UI kit, routes, i18n | *Mobile structure*, *Mobile UI kit and routes*, *Mobile i18n* | ENG-370..393, ENG-490..498, ENG-105..114, ENG-340..345, ENG-150..154 |
| Generators | *Generators* | ENG-510..517 |
| Toolchain, gates, commits, dependencies, docs | *Workflow* | ENG-530..537 |

## Enums in short

The enum rules are the ones agents most often get wrong, so here is the path through them:

- A column with a closed set of values is `text`, and its Rust field is the enum of its one
  value set: in `crates/kernel/core/src/enums.rs` when a client or several modules use it (mirrored
  from `packages/core`), else in the owning module's `domain` (ENG-104, ENG-127, ENG-402).
- An enum a client needs lives in `packages/core/src/enums` (`pnpm gen core:enum`, which also
  appends the Rust mirror to `apps/rust-api/crates/kernel/core/src/enums.rs` with the same strings);
  `pnpm --filter rust-api check:enums` fails when a core enum has no mirror, when the value sets
  differ, or when `enums.rs` holds an enum core lacks (ENG-104, ENG-320, ENG-596).
- On web and mobile, an enum the API exposes is imported from `@repo/core` when core has it and its
  string values are the generated ones; an enum only the API knows stays the generated type
  (ENG-241, ENG-230). `ErrorCode`, `PermissionKey` and limits are always core's.
- Clients compare enum values through members, never string literals (ENG-320).

## Request validation

The rule is ENG-604; this is the pattern. The reference is the users module
(`apps/rust-api/crates/modules/users/src/http/`, tests in `http/validation_tests.rs`); what stays
outside the declared rules on purpose is listed in [`validation-audit.md`](validation-audit.md).

1. **Declare the rules on the DTO**, next to the same bound in `#[schema]` / `#[param]` (the
   contract and the check must agree; `validator` takes a `u64` literal, so pin a domain constant with
   `const _: () = assert!(MAX == 500);` as `delete_account.rs` does):

   ```rust
   use validator::Validate;

   #[derive(Debug, Deserialize, ToSchema, Validate)]
   #[serde(rename_all = "camelCase", deny_unknown_fields)]
   pub struct RequestPhoneChangeInput {
       #[schema(max_length = 32)]
       #[validate(length(max = 32))]
       new_phone: String,
       #[schema(min_length = 2, max_length = 2, nullable = false)]
       #[validate(custom(function = "empty_or_two"))]
       country: Option<String>,
       #[validate(nested)]              // a nested DTO or a Vec of them
       device: DeviceInputBody,
   }
   ```

   Rules on an `Option` run only on `Some`. Built-ins: `length`, `range`, `regex(path = *STATIC)`,
   `email`, `nested`, `custom`. Shared custom rules are in `rb_kernel_core::validate::rule`
   (`uuid`, `email`, `e164`, `version`, `not_blank`); a module rule returns
   `ValidationError::new(ValidationRule::X.as_str())` with a message. Field names become wire names
   by `snake_case` → `camelCase`, the DTO convention; a DTO that renames a field otherwise needs a
   custom message or a matching Rust name. A port DTO may derive `Validate` too (ENG-583 allows
   `validator` in `*_port`).

2. **Take it validated** in the handler: `Valid(Json(body)): Valid<Json<T>>`,
   `Valid(Query(q)): Valid<Query<T>>`, `Valid(Path(p)): Valid<Path<T>>` (`rb_kernel_http`). When a
   rate limit that counts every attempt must run first, keep `Json<T>` and call
   `rb_kernel_http::validate_in("body", &body)` after it (`restore_account.rs`).

3. **List the 422** in the operation: `responses((status = 200, …), ValidationFailed)`.

4. **Rules that need I/O or several fields** run in the use case through
   `rb_kernel_core::validate::Violations`, which answers the same body:

   ```rust
   let mut v = Violations::new();
   v.check(input.ends_at > input.starts_at, "body.endsAt", ValidationRule::Range, "expected after startsAt");
   v.unique("body.slug", self.repo.slug_taken(tx.conn(), &input.slug)).await?;
   v.exists("body.fileId", self.files.owned(user_id, &input.file_id)).await?;
   v.into_result()?;
   ```

   A field that already failed is not looked up. The database constraint still decides a race;
   a refusal that has a domain code (`IDENTITY_IN_USE`, `INVALID_EMAIL`…) keeps it.

5. **PATCH** fields that tell "left out" from "null" are `Sometimes<T>` (`rb_kernel_http`):
   `#[serde(default)]` (without it a left-out field reads as `Null`) and
   `#[schema(value_type = Option<T>)]`; rules apply to a value only; the use case gets
   `into_patch()` (`Option<Option<T>>`: `None` keep, `Some(None)` clear).

The body every client sees (`application/problem+json`, status 422):

```json
{
  "title": "Unprocessable Entity",
  "status": 422,
  "code": "VALIDATION_FAILED",
  "detail": "validation failed",
  "errors": [
    { "code": "LENGTH", "location": "body.country", "message": "expected length 2" },
    { "code": "LENGTH", "location": "body.newPhone", "message": "expected length <= 32" }
  ]
}
```

Every broken rule is listed, sorted by `location`; the value is never echoed. `code` is
`ValidationRule` of `@repo/core`; clients translate by `code` and `location`, never by `message`. A
body that does not deserialise is the same 422 with `TYPE`, `REQUIRED` or `ENUM`; malformed JSON is
400 `BAD_REQUEST`.

