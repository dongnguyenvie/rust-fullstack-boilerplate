//! The invitation mail of a new staff account (Go `module/admin/invite_mail.go`, template
//! `admin-invite`).

use rb_infra_mailer::Data;
use rb_kernel_core::AppError;

use super::UseCases;

impl UseCases {
    /// Mails the temporary password to the invitee. Locale left out: the template renders English,
    /// as Go's.
    pub(super) async fn send_invite(
        &self,
        to: &str,
        role: &str,
        temporary_password: &str,
    ) -> Result<(), AppError> {
        let mut data = Data::new();
        data.insert("role".into(), role.into());
        data.insert("temporaryPassword".into(), temporary_password.into());
        data.insert(
            "signInUrl".into(),
            format!("{}/admin", self.web_url.trim_end_matches('/')).into(),
        );
        self.mail
            .send("admin-invite", to, &data)
            .await
            .map_err(AppError::internal)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "not covered: needs a recording TemplatedMailer; the invitation send is exercised by admin_http accounts_create_list_disable_enable_role_reset (inviteEmailQueued) but the template data is not asserted: unit: send_invite renders admin-invite with role, temporaryPassword and signInUrl = <PUBLIC_WEB_URL>/admin"]
    fn invite_mail_data() {}
}
