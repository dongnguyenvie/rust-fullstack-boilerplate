//! Request validation (ENG-604) and the input checks a schema cannot express.
//!
//! - The bool checks ([`email`], [`e164`], [`version`], [`one_of`]): a use case refuses with its own
//!   domain code (`INVALID_EMAIL`…).
//! - [`rule`]: the same checks as `validator` custom rules, for `#[validate(custom(function = …))]`
//!   on a request DTO.
//! - [`problem`]: a `validator::ValidationErrors` as the one 422 `VALIDATION_FAILED` body, one
//!   `errors[]` member `{ code, location, message }` per broken rule, located by the wire name
//!   (`body.device.deviceId`, `query.first`, `body.items[2].id`).
//! - [`Violations`]: the hook a use case calls for the rules that need I/O (`UNIQUE`, `EXISTS`) or
//!   several fields, answering the same body.

use std::borrow::Cow;
use std::future::Future;

use serde_json::Value;
use validator::{ValidateEmail, ValidationError, ValidationErrors, ValidationErrorsKind};

use crate::enums::ValidationRule;
use crate::error::{AppError, FieldError};

/// Trims and lower-cases an address.
pub fn normalize_email(s: &str) -> String {
    s.trim().to_lowercase()
}

/// A plain address (no display name), at most 254 characters.
pub fn email(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 254
        && !s.chars().any(|c| c.is_whitespace() || c == '<' || c == '>')
        && s.validate_email()
}

/// A phone number in E.164 form (`+84901234567`).
pub fn e164(s: &str) -> bool {
    let Some(digits) = s.strip_prefix('+') else {
        return false;
    };
    (7..=15).contains(&digits.len())
        && digits.bytes().all(|b| b.is_ascii_digit())
        && !digits.starts_with('0')
}

/// A `MAJOR.MINOR.PATCH` app version.
pub fn version(s: &str) -> bool {
    let mut parts = s.split('.');
    let ok =
        |p: Option<&str>| p.is_some_and(|p| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit()));
    ok(parts.next()) && ok(parts.next()) && ok(parts.next()) && parts.next().is_none()
}

/// Whether `v` is one of the allowed values.
pub fn one_of<T: PartialEq>(v: &T, allowed: &[T]) -> bool {
    allowed.contains(v)
}

/// `validator` custom rules over the checks above (`#[validate(custom(function = …))]`); each error
/// carries its [`ValidationRule`] as code and the standard message.
pub mod rule {
    use validator::ValidationError;

    use super::ValidationRule;

    fn err(rule: ValidationRule) -> ValidationError {
        ValidationError::new(rule.as_str())
    }

    /// A UUID (RFC 9562), any version: `UUID`.
    pub fn uuid(s: &str) -> Result<(), ValidationError> {
        if crate::ids::valid(s) {
            Ok(())
        } else {
            Err(err(ValidationRule::Uuid))
        }
    }

    /// A plain address of at most 254 characters ([`super::email`]): `EMAIL`.
    pub fn email(s: &str) -> Result<(), ValidationError> {
        if super::email(s) {
            Ok(())
        } else {
            Err(err(ValidationRule::Email))
        }
    }

    /// An E.164 phone number ([`super::e164`]): `PHONE`.
    pub fn e164(s: &str) -> Result<(), ValidationError> {
        if super::e164(s) {
            Ok(())
        } else {
            Err(err(ValidationRule::Phone))
        }
    }

    /// A `MAJOR.MINOR.PATCH` version ([`super::version`]): `PATTERN`.
    pub fn version(s: &str) -> Result<(), ValidationError> {
        if super::version(s) {
            Ok(())
        } else {
            Err(err(ValidationRule::Pattern)
                .with_message("expected string to match pattern MAJOR.MINOR.PATCH".into()))
        }
    }

    /// Something besides white space: `REQUIRED`.
    pub fn not_blank(s: &str) -> Result<(), ValidationError> {
        if s.trim().is_empty() {
            Err(err(ValidationRule::Required))
        } else {
            Ok(())
        }
    }
}

/// The 422 `VALIDATION_FAILED` of `errors`, found in `place` (`body`, `query`, `path`).
pub fn problem(place: &str, errors: &ValidationErrors) -> AppError {
    AppError::validation(field_errors(place, errors))
}

/// One [`FieldError`] per broken rule, sorted by location (rules of one field keep their order).
/// Rust field names become wire names (`snake_case` to `camelCase`, the DTO convention); a
/// struct-level rule (`#[validate(schema(…))]`) is located at `place`.
pub fn field_errors(place: &str, errors: &ValidationErrors) -> Vec<FieldError> {
    let mut out = Vec::new();
    flatten(place, errors, &mut out);
    out.sort_by(|a, b| a.location.cmp(&b.location));
    out
}

fn flatten(prefix: &str, errors: &ValidationErrors, out: &mut Vec<FieldError>) {
    for (name, kind) in errors.errors() {
        let at = if name == "__all__" {
            prefix.to_owned()
        } else {
            format!("{prefix}.{}", wire_name(name))
        };
        match kind {
            ValidationErrorsKind::Field(list) => {
                out.extend(list.iter().map(|e| field_error(&at, e)))
            }
            ValidationErrorsKind::Struct(inner) => flatten(&at, inner, out),
            ValidationErrorsKind::List(items) => {
                for (i, inner) in items {
                    flatten(&format!("{at}[{i}]"), inner, out);
                }
            }
        }
    }
}

/// `first_name` → `firstName` (and `r#type` → `type`).
fn wire_name(name: &str) -> String {
    let name = name.strip_prefix("r#").unwrap_or(name);
    let mut out = String::with_capacity(name.len());
    let mut upper = false;
    for c in name.chars() {
        if c == '_' {
            upper = !out.is_empty();
        } else if upper {
            out.extend(c.to_uppercase());
            upper = false;
        } else {
            out.push(c);
        }
    }
    out
}

fn field_error(location: &str, e: &ValidationError) -> FieldError {
    let code = rule_of(&e.code);
    let message = match &e.message {
        Some(m) => m.to_string(),
        None => default_message(code, e),
    };
    FieldError::rule(location, code, message)
}

/// The rule of a `validator` code: its built-in rules, or a [`ValidationRule`] string (custom
/// rules); anything else is `INVALID`.
fn rule_of(code: &str) -> ValidationRule {
    match code {
        "length" => ValidationRule::Length,
        "range" => ValidationRule::Range,
        "email" => ValidationRule::Email,
        "regex" | "non_control_character" | "contains" | "does_not_contain" => {
            ValidationRule::Pattern
        }
        "required" | "required_nested" => ValidationRule::Required,
        "url" => ValidationRule::Url,
        other => ValidationRule::ALL
            .iter()
            .copied()
            .find(|r| r.as_str() == other)
            .unwrap_or(ValidationRule::Invalid),
    }
}

fn param(e: &ValidationError, name: &str) -> Option<String> {
    e.params.get(&Cow::Borrowed(name)).map(|v| match v {
        Value::String(s) => s.clone(),
        other => other.to_string(),
    })
}

/// The wording the hand-written checks used (`expected length <= 100`), so a migrated operation
/// answers the same message.
fn default_message(rule: ValidationRule, e: &ValidationError) -> String {
    match rule {
        ValidationRule::Length => {
            let (min, max) = (param(e, "min"), param(e, "max"));
            match (param(e, "equal"), min, max) {
                (Some(n), _, _) => format!("expected length {n}"),
                (None, Some(a), Some(b)) => format!("expected length between {a} and {b}"),
                (None, Some(a), None) => format!("expected length >= {a}"),
                (None, None, Some(b)) => format!("expected length <= {b}"),
                (None, None, None) => "invalid length".to_owned(),
            }
        }
        ValidationRule::Range => match (
            param(e, "min"),
            param(e, "max"),
            param(e, "exclusive_min"),
            param(e, "exclusive_max"),
        ) {
            (Some(a), Some(b), _, _) => format!("expected number between {a} and {b}"),
            (Some(a), None, _, _) => format!("expected number >= {a}"),
            (None, Some(b), _, _) => format!("expected number <= {b}"),
            (None, None, Some(a), _) => format!("expected number > {a}"),
            (None, None, None, Some(b)) => format!("expected number < {b}"),
            (None, None, None, None) => "out of range".to_owned(),
        },
        ValidationRule::Required => "required".to_owned(),
        ValidationRule::Pattern => "expected string to match pattern".to_owned(),
        ValidationRule::Email => "expected string to be RFC 5322 email".to_owned(),
        ValidationRule::Phone => "expected string to be E.164 phone number".to_owned(),
        ValidationRule::Uuid => "expected string to be RFC 9562 UUID".to_owned(),
        ValidationRule::Url => "expected string to be RFC 3986 uri".to_owned(),
        ValidationRule::Unique => "already in use".to_owned(),
        ValidationRule::Exists => "not found".to_owned(),
        ValidationRule::Enum => "expected one of the allowed values".to_owned(),
        ValidationRule::Type => "invalid type".to_owned(),
        ValidationRule::Invalid => "invalid".to_owned(),
    }
}

/// The field errors a use case collects for the rules a DTO cannot hold: a value that must be
/// unique or must exist (I/O), or a rule over several fields. It answers the same 422 body as the
/// extractor:
///
/// ```ignore
/// let mut v = Violations::new();
/// v.unique("body.email", repo.email_taken(&mut tx.conn(), &email)).await?;
/// v.exists("body.attachmentFileId", files.owned(&user_id, &file_id)).await?;
/// v.into_result()?;
/// ```
#[derive(Debug, Default)]
pub struct Violations {
    errors: Vec<FieldError>,
}

impl Violations {
    /// No violation yet.
    pub fn new() -> Self {
        Self::default()
    }

    /// Records that `location` broke `rule`.
    pub fn add(
        &mut self,
        location: impl Into<String>,
        rule: ValidationRule,
        message: impl Into<String>,
    ) -> &mut Self {
        self.errors.push(FieldError::rule(location, rule, message));
        self
    }

    /// Records `rule` at `location` unless `ok`.
    pub fn check(
        &mut self,
        ok: bool,
        location: impl Into<String>,
        rule: ValidationRule,
        message: impl Into<String>,
    ) -> &mut Self {
        if !ok {
            self.add(location, rule, message);
        }
        self
    }

    /// Adds the errors of a `validator` run, found in `place`.
    pub fn extend(&mut self, place: &str, errors: &ValidationErrors) -> &mut Self {
        self.errors.extend(field_errors(place, errors));
        self
    }

    /// Whether `location` already has a violation (an async rule skips such a field).
    pub fn has(&self, location: &str) -> bool {
        self.errors
            .iter()
            .any(|e| e.location.as_deref() == Some(location))
    }

    /// `UNIQUE` at `location` when `taken` resolves to `true`. Not awaited when the field already
    /// broke a rule; a lookup error is returned as is (it is not the client's fault).
    pub async fn unique<F>(&mut self, location: &str, taken: F) -> Result<(), AppError>
    where
        F: Future<Output = Result<bool, AppError>>,
    {
        if !self.has(location) && taken.await? {
            self.add(location, ValidationRule::Unique, "already in use");
        }
        Ok(())
    }

    /// `EXISTS` at `location` when `found` resolves to `false`, as [`Violations::unique`].
    pub async fn exists<F>(&mut self, location: &str, found: F) -> Result<(), AppError>
    where
        F: Future<Output = Result<bool, AppError>>,
    {
        if !self.has(location) && !found.await? {
            self.add(location, ValidationRule::Exists, "not found");
        }
        Ok(())
    }

    /// Whether nothing was recorded.
    pub fn is_empty(&self) -> bool {
        self.errors.is_empty()
    }

    /// `Ok` when nothing was recorded, else the 422 `VALIDATION_FAILED` with every error, sorted by
    /// location.
    pub fn into_result(mut self) -> Result<(), AppError> {
        if self.errors.is_empty() {
            return Ok(());
        }
        self.errors.sort_by(|a, b| a.location.cmp(&b.location));
        Err(AppError::validation(self.errors))
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]
    use super::*;
    use validator::Validate;

    #[test]
    fn validators() {
        for ok in ["a@b.co", "user.name+tag@example.com", "x@sub.example.org"] {
            assert!(email(ok), "{ok}");
        }
        for bad in [
            "",
            "plain",
            "a@",
            "@b.co",
            "a b@c.co",
            "Name <a@b.co>",
            "a@b.co ",
        ] {
            assert!(!email(bad), "{bad:?}");
        }
        assert!(!email(&format!("{}@example.com", "a".repeat(250))));
        assert_eq!(normalize_email("  Foo@Bar.COM "), "foo@bar.com");

        for ok in ["+84901234567", "+14155552671", "+1234567"] {
            assert!(e164(ok), "{ok}");
        }
        for bad in [
            "84901234567",
            "+0123456789",
            "+123456",
            "+1234567890123456",
            "+84 901234567",
            "+84a01234567",
            "+",
            "",
        ] {
            assert!(!e164(bad), "{bad:?}");
        }

        for ok in ["1.0.0", "10.20.30", "0.0.1"] {
            assert!(version(ok), "{ok}");
        }
        for bad in [
            "1.0",
            "1.0.0.0",
            "1..0",
            "a.b.c",
            "",
            "1.0.0-beta",
            "v1.0.0",
        ] {
            assert!(!version(bad), "{bad:?}");
        }
        assert!(one_of(&"a", &["a", "b"]));
        assert!(!one_of(&"c", &["a", "b"]));
    }

    #[derive(Debug, Validate)]
    struct Device {
        #[validate(custom(function = "rule::uuid"))]
        device_id: String,
        #[validate(length(max = 3))]
        app_version: Option<String>,
    }

    #[derive(Debug, Validate)]
    struct Body {
        #[validate(length(min = 1, max = 5), custom(function = "rule::not_blank"))]
        first_name: String,
        #[validate(range(min = 1, max = 50))]
        first: i64,
        #[validate(custom(function = "rule::email"))]
        r#email: String,
        #[validate(nested)]
        device: Device,
        #[validate(nested)]
        items: Vec<Device>,
        #[validate(length(equal = 2), regex(path = *UPPER, message = "two capitals"))]
        country: Option<String>,
    }

    static UPPER: std::sync::LazyLock<regex::Regex> =
        std::sync::LazyLock::new(|| regex::Regex::new("^[A-Z]+$").unwrap());

    fn good() -> Body {
        Body {
            first_name: "Ann".into(),
            first: 10,
            email: "a@b.co".into(),
            device: Device {
                device_id: crate::ids::new_string(),
                app_version: None,
            },
            items: vec![],
            country: Some("VN".into()),
        }
    }

    #[test]
    fn problem_body_of_validator_errors() {
        assert!(good().validate().is_ok());

        let mut b = good();
        b.first_name = "      ".into();
        b.first = 0;
        b.email = "nope".into();
        b.device.device_id = "x".into();
        b.device.app_version = Some("1.0.0".into());
        b.items = vec![
            good().device,
            Device {
                device_id: "y".into(),
                app_version: None,
            },
        ];
        b.country = Some("vnm".into());
        let errs = b.validate().unwrap_err();
        let e = problem("body", &errs);
        assert_eq!(
            (e.status(), e.code()),
            (422, crate::codes::VALIDATION_FAILED)
        );
        let got: Vec<(String, &str, String)> = e
            .details()
            .iter()
            .map(|f| {
                (
                    f.location.clone().unwrap(),
                    f.code.unwrap().as_str(),
                    f.message.clone().unwrap(),
                )
            })
            .collect();
        let want = [
            ("body.country", "LENGTH", "expected length 2"),
            ("body.country", "PATTERN", "two capitals"),
            ("body.device.appVersion", "LENGTH", "expected length <= 3"),
            (
                "body.device.deviceId",
                "UUID",
                "expected string to be RFC 9562 UUID",
            ),
            (
                "body.email",
                "EMAIL",
                "expected string to be RFC 5322 email",
            ),
            ("body.first", "RANGE", "expected number between 1 and 50"),
            (
                "body.firstName",
                "LENGTH",
                "expected length between 1 and 5",
            ),
            ("body.firstName", "REQUIRED", "required"),
            (
                "body.items[1].deviceId",
                "UUID",
                "expected string to be RFC 9562 UUID",
            ),
        ];
        let want: Vec<(String, &str, String)> = want
            .iter()
            .map(|(l, c, m)| ((*l).to_owned(), *c, (*m).to_owned()))
            .collect();
        assert_eq!(got, want);

        let json = serde_json::to_value(crate::Problem::from_error(&e, None)).unwrap();
        assert_eq!(
            json["errors"][0],
            serde_json::json!({"code": "LENGTH", "location": "body.country", "message": "expected length 2"}),
            "no value is echoed"
        );
    }

    #[test]
    fn rule_codes_and_names() {
        assert_eq!(wire_name("first_name"), "firstName");
        assert_eq!(wire_name("r#type"), "type");
        assert_eq!(wire_name("id"), "id");
        assert_eq!(wire_name("a_b_c"), "aBC");
        assert_eq!(rule_of("regex"), ValidationRule::Pattern);
        assert_eq!(rule_of("UNIQUE"), ValidationRule::Unique);
        assert_eq!(rule_of("whatever"), ValidationRule::Invalid);
        assert!(rule::version("1.2.3").is_ok());
        assert_eq!(rule::version("1.2").unwrap_err().code, "PATTERN");
        assert_eq!(rule::e164("123").unwrap_err().code, "PHONE");
        assert!(rule::e164("+84901234567").is_ok());
    }

    #[tokio::test]
    async fn violations_hook() {
        let mut v = Violations::new();
        assert!(v.is_empty());
        v.check(true, "body.a", ValidationRule::Required, "required");
        v.unique("body.email", async { Ok(true) }).await.unwrap();
        v.exists("body.fileId", async { Ok(false) }).await.unwrap();
        v.exists("body.other", async { Ok(true) }).await.unwrap();
        // a field that already failed is not looked up again
        v.unique("body.email", async { panic!("not awaited") })
            .await
            .unwrap();
        let err = v
            .unique("body.x", async {
                Err(AppError::internal(std::io::Error::other("db")))
            })
            .await
            .unwrap_err();
        assert_eq!(err.status(), 500);
        let e = v.into_result().unwrap_err();
        let got: Vec<_> = e
            .details()
            .iter()
            .map(|f| (f.location.as_deref().unwrap(), f.code.unwrap()))
            .collect();
        assert_eq!(
            got,
            [
                ("body.email", ValidationRule::Unique),
                ("body.fileId", ValidationRule::Exists)
            ]
        );
        assert!(Violations::new().into_result().is_ok());
    }
}
