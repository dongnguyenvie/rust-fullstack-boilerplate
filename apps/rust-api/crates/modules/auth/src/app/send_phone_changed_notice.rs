use rb_kernel_core::enums::Locale;

use super::UseCases;

impl UseCases {
    /// Texts the old number that the account moved to another one (Go `SendPhoneChangedNotice`,
    /// ACC-158): only the last 2 digits of the new number; a failure is logged.
    pub async fn send_phone_changed_notice(
        &self,
        previous_e164: &str,
        new_e164: &str,
        locale: Locale,
    ) {
        let tail = &new_e164[new_e164.len().saturating_sub(2)..];
        let body = if locale == Locale::Vi {
            format!(
                "Số điện thoại của tài khoản Boilerplate đã được đổi sang số kết thúc bằng {tail}. Nếu không phải bạn, hãy liên hệ hỗ trợ."
            )
        } else {
            format!(
                "Your Boilerplate account phone number was changed to one ending in {tail}. If this wasn't you, contact support."
            )
        };
        if let Err(e) = self.sms.send(previous_e164, &body).await {
            tracing::warn!(error = %e, "sms_change_notice_failed");
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: send_phone_changed_notice texts the old number the EN/VI body with the last 2 digits; a failure only logs"]
    fn notice_body() {}
}
