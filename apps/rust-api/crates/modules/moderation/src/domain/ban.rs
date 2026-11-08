//! The ban list's keyed hash (ACC-70, MOD-22): the list never holds a value, only
//! `HMAC-SHA256(BAN_LIST_SECRET, value)` in hex.

use rb_infra_security::hmac_sha256_hex;

pub const KIND_EMAIL: &str = "EMAIL";
pub const KIND_PROVIDER_SUBJECT: &str = "PROVIDER_SUBJECT";
pub const KIND_PHONE: &str = "PHONE";

/// Characters of the hash shown to staff.
pub const HASH_PREFIX_LEN: usize = 12;

/// Trimmed, address part only, lower case (Go `canonicalEmail`); the input unchanged when it does not
/// parse as an address.
pub fn canonical_email(raw: &str) -> String {
    let t = raw.trim();
    // `Name <a@b>` form: the address between the angle brackets.
    let addr = match (t.rfind('<'), t.rfind('>')) {
        (Some(open), Some(close)) if open < close => &t[open + 1..close],
        _ => t,
    };
    addr.trim().to_lowercase()
}

/// The value as the hash takes it: an email is canonicalised, the rest is as given.
pub fn normalise(kind: &str, value: &str) -> String {
    if kind == KIND_EMAIL {
        canonical_email(value)
    } else {
        value.trim().to_owned()
    }
}

/// `HMAC-SHA256(secret, value)` in hex.
pub fn hash(secret: &[u8], value: &str) -> String {
    hmac_sha256_hex(secret, value.as_bytes())
}

/// The first [`HASH_PREFIX_LEN`] characters of a hash.
pub fn prefix(hash: &str) -> String {
    hash.chars().take(HASH_PREFIX_LEN).collect()
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: hash is HMAC-SHA256 hex of the Go BAN_LIST_SECRET, prefix is 12 chars, email canonical form"]
    fn ban_hash() {}
}
