/// The `major.minor.patch` prefix of `v` (after trimming), any suffix ignored (Go `parseVersion`).
fn parse(v: &str) -> Option<[u64; 3]> {
    let mut rest = v.trim();
    let mut out = [0u64; 3];
    for (i, part) in out.iter_mut().enumerate() {
        let digits = rest.bytes().take_while(u8::is_ascii_digit).count();
        if digits == 0 {
            return None;
        }
        *part = rest[..digits].parse().unwrap_or(u64::MAX);
        rest = &rest[digits..];
        if i < 2 {
            rest = rest.strip_prefix('.')?;
        }
    }
    Some(out)
}

/// Whether `version` is strictly below `target`, ignoring any suffix (APP-24). An unparsable side
/// never counts as outdated (fail-open, APP-27).
pub fn is_below(version: &str, target: Option<&str>) -> bool {
    let Some(target) = target else { return false };
    match (parse(version), parse(target)) {
        (Some(a), Some(b)) => a < b,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: is_below compares major.minor.patch, ignores suffixes, fails open on junk"]
    fn is_below_cases() {}
}
