//! Input checks a schema cannot express. Each returns a bool; the caller refuses with its own
//! error code.

use validator::ValidateEmail;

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

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: email, e164 and version accept and refuse the same inputs as the Go validate tests"]
    fn validators() {}
}
