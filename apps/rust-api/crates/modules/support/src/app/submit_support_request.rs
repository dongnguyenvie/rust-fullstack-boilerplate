use rb_kernel_core::enums::{
    DevicePlatform, FileFeatureType, SupportCategory, SupportRequestStatus,
};
use rb_kernel_core::{AppError, codes, ids, validate};

use super::{Row, UseCases};
use crate::domain::{MESSAGE_MAX, MESSAGE_MIN, Request, email_required, invalid_attachment};

/// What `submitSupportRequest` takes.
#[derive(Debug, Clone, PartialEq)]
pub struct SubmitSupportRequestInput {
    pub category: SupportCategory,
    pub message: String,
    pub email: String,
    pub app_version: String,
    pub platform: Option<DevicePlatform>,
    pub locale: String,
    pub attachment_file_id: String,
}

fn some(v: &str) -> Option<String> {
    (!v.is_empty()).then(|| v.to_owned())
}

impl UseCases {
    /// Saves a request from a signed-in member (`user_id` set) or from the website (email
    /// required), claims the screenshot, and mails the inbox and the requester (APP-15..20b).
    pub async fn submit_support_request(
        &self,
        user_id: Option<&str>,
        input: SubmitSupportRequestInput,
    ) -> Result<Row, AppError> {
        let email = validate::normalize_email(&input.email);
        if user_id.is_none() && email.is_empty() {
            return Err(email_required());
        }
        if !email.is_empty() && !validate::email(&email) {
            return Err(AppError::bad_request(codes::INVALID_EMAIL, ""));
        }
        let msg = input.message.trim().to_owned();
        let n = msg.chars().count();
        if !(MESSAGE_MIN..=MESSAGE_MAX).contains(&n) {
            return Err(AppError::bad_request(
                codes::VALIDATION_FAILED,
                "message must be 10 to 2000 characters",
            ));
        }

        let mut r = Request {
            id: ids::new_string(),
            user_id: user_id.map(str::to_owned),
            email: some(&email),
            category: input.category,
            message: msg,
            app_version: some(&input.app_version),
            platform: input.platform.map(|p| p.as_str().to_owned()),
            locale: some(&input.locale),
            attachment_file_id: None,
            status: SupportRequestStatus::Open,
            admin_note: None,
            closed_by_id: None,
            closed_at: None,
            created_at: self.clock.now(),
        };

        let mut attached = false;
        if !input.attachment_file_id.is_empty() {
            // APP-20b: a confirmed screenshot upload of this member, claimed once.
            let Some(uid) = user_id else {
                return Err(invalid_attachment());
            };
            let fid = &input.attachment_file_id;
            match self.files.get(fid, uid).await {
                Ok(f) if f.feature_type == FileFeatureType::SupportScreenshot => {}
                _ => return Err(invalid_attachment()),
            }
            if !self.files.attach(fid, uid).await? {
                return Err(invalid_attachment());
            }
            attached = true;
            r.attachment_file_id = Some(fid.clone());
        }
        if let Err(e) = self.repo.create(self.db.conn(), &r).await {
            if attached && let Some(fid) = &r.attachment_file_id {
                let _ = self.files.release(fid).await;
            }
            return Err(e.into());
        }

        let member = self.member_of(&r).await;
        let to = if email.is_empty() {
            member
                .as_ref()
                .and_then(|m| m.email.clone())
                .unwrap_or_default()
        } else {
            email
        };
        self.mail_request_received(&r, &to).await;
        Ok(self.row_of(r, member).await)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): unit: submitSupportRequest rules (EMAIL_REQUIRED signed out, INVALID_EMAIL, message 10..2000, INVALID_ATTACHMENT, release on insert failure)"]
    fn submit_support_request_rules() {}
}
