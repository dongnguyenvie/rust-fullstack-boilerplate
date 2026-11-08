//! SES events through SNS (Go `biz/sns_events.go`, MKT-20): the envelope and its mapping to
//! provider events.

use serde::Deserialize;

use super::provider_event::ProviderEvent;

/// The SNS HTTP(S) envelope
/// (<https://docs.aws.amazon.com/sns/latest/dg/sns-message-and-json-formats.html>).
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default, rename_all = "PascalCase")]
pub struct SnsEnvelope {
    pub r#type: String,
    pub message_id: String,
    pub topic_arn: String,
    pub message: String,
    pub timestamp: String,
    pub signature: String,
    pub signature_version: String,
    #[serde(rename = "SigningCertURL")]
    pub signing_cert_url: String,
    pub subject: String,
    pub token: String,
    #[serde(rename = "SubscribeURL")]
    pub subscribe_url: String,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Recipient {
    #[serde(rename = "emailAddress")]
    email_address: String,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct CommonHeaders {
    #[serde(rename = "messageId")]
    message_id: String,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct SesMail {
    #[serde(rename = "commonHeaders")]
    common_headers: CommonHeaders,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct SesBounce {
    #[serde(rename = "bounceType")]
    bounce_type: String,
    #[serde(rename = "bouncedRecipients")]
    bounced_recipients: Vec<Recipient>,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct SesComplaint {
    #[serde(rename = "complainedRecipients")]
    complained_recipients: Vec<Recipient>,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct SesEvent {
    #[serde(rename = "notificationType")]
    notification_type: String,
    #[serde(rename = "eventType")]
    event_type: String,
    mail: SesMail,
    bounce: SesBounce,
    complaint: SesComplaint,
}

/// Maps a Notification to provider events: permanent bounces, complaints and opens; everything
/// else (transient bounce, delivery, send) maps to nothing.
pub fn sns_events(e: &SnsEnvelope) -> Vec<ProviderEvent> {
    let Ok(ses) = serde_json::from_str::<SesEvent>(&e.message) else {
        return Vec::new();
    };
    let kind = if ses.event_type.is_empty() {
        ses.notification_type.as_str()
    } else {
        ses.event_type.as_str()
    };
    let mut id = ses.mail.common_headers.message_id.trim().to_owned();
    if !id.is_empty() && !id.starts_with('<') {
        id = format!("<{id}>");
    }
    let event = |kind: &str, email: &str| ProviderEvent {
        kind: kind.to_owned(),
        email: email.to_owned(),
        message_id: id.clone(),
    };
    let addresses = |rs: &[Recipient]| -> Vec<String> {
        rs.iter()
            .map(|r| r.email_address.trim().to_owned())
            .filter(|a| !a.is_empty())
            .collect()
    };
    match kind {
        "Bounce" if ses.bounce.bounce_type == "Permanent" => {
            addresses(&ses.bounce.bounced_recipients)
                .iter()
                .map(|a| event("bounce", a))
                .collect()
        }
        "Complaint" => addresses(&ses.complaint.complained_recipients)
            .iter()
            .map(|a| event("complaint", a))
            .collect(),
        "Open" if !id.is_empty() => vec![event("open", "")],
        _ => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: sns_events maps a permanent bounce, a complaint and an open (message id wrapped in <>), maps a transient bounce, delivery, send and bad JSON to nothing"]
    fn sns_events_mapping() {}
}
