//! The template data of a campaign in one locale (Go `biz/campaign_props.go`, MKT-7, MKT-10): the
//! localized copy with `{firstName}` filled in, and the unsubscribe page link.

use rb_infra_mailer::Data;
use serde_json::Value;

use super::Marketing;
use crate::domain::campaign::Campaign;

/// Percent-encodes a query value the way Go `url.QueryEscape` does.
pub(super) fn query_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(char::from(b));
            }
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

/// The data of the `marketing-campaign` template.
pub(super) fn campaign_props(
    cfg: &Marketing,
    c: &Campaign,
    locale: &str,
    first_name: &str,
    unsub_token: &str,
) -> Data {
    let vi = locale == "vi";
    let pick = |en: &str, vn: &str| (if vi { vn } else { en }).to_owned();
    let name = match first_name.trim() {
        "" if vi => "bạn",
        "" => "there",
        n => n,
    };
    let fill = |t: &str| t.replace("{firstName}", name);
    let subject = pick(&c.subject_en, &c.subject_vi);
    let preview = match pick(&c.preview_en, &c.preview_vi) {
        p if p.is_empty() => subject.clone(),
        p => p,
    };
    let opt = |v: &Option<String>| v.clone().unwrap_or_default();
    let prefix = if vi { "/vi" } else { "" };
    let mut d = Data::new();
    let mut put = |k: &str, v: String| {
        d.insert(k.to_owned(), Value::String(v));
    };
    put("locale", (if vi { "vi" } else { "en" }).to_owned());
    put("subject", fill(&subject));
    put("preview", fill(&preview));
    put(
        "body",
        fill(&pick(&c.body_en, &c.body_vi)).trim().to_owned(),
    );
    put(
        "ctaLabel",
        pick(&opt(&c.cta_label_en), &opt(&c.cta_label_vi)),
    );
    put("ctaUrl", opt(&c.cta_url));
    put(
        "unsubscribeUrl",
        format!(
            "{}{prefix}/unsubscribe?token={}",
            cfg.public_web_url.trim_end_matches('/'),
            query_escape(unsub_token)
        ),
    );
    d
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: {firstName} is filled (bạn / there when blank), the preview falls back to the subject, the unsubscribe link is /vi-prefixed for vi and the token is query-escaped"]
    fn campaign_props_rules() {}
}
