use rb_infra_mailer::Data;
use rb_kernel_core::enums::Locale;
use rb_kernel_core::{AppError, validate};
use rb_mod_auth_port::OtpChallenge;

use super::UseCases;
use super::otp::{
    DAY, HOUR, OTP_PER_EMAIL_PER_DAY, OTP_PER_IP_PER_HOUR, OTP_TTL, OtpLimit, hashed,
};
use crate::domain::invalid_email;

/// The locale of a code message: Vietnamese or English (Go `otpLocale`).
pub(crate) fn otp_locale(l: Locale) -> Locale {
    if l == Locale::Vi {
        Locale::Vi
    } else {
        Locale::En
    }
}

impl UseCases {
    /// Mails a sign-in code (Go `RequestEmailOtp`, ACC-1..11): 30 per client address and hour, 10
    /// per address and day, then the mail template `otp-code`.
    pub async fn request_email_otp(
        &self,
        raw_email: &str,
        locale: Locale,
        ip: &str,
    ) -> Result<OtpChallenge, AppError> {
        let email = validate::normalize_email(raw_email);
        if !validate::email(&email) {
            return Err(invalid_email());
        }
        let limits = [
            OtpLimit::new(format!("otp-ip:{}", hashed(ip)), OTP_PER_IP_PER_HOUR, HOUR),
            OtpLimit::new(
                format!("otp-email:{}", hashed(&email)),
                OTP_PER_EMAIL_PER_DAY,
                DAY,
            ),
        ];
        let locale = otp_locale(locale);
        let to = email.as_str();
        self.issue_otp(&email, &limits, |code| async move {
            let mut data = Data::new();
            data.insert("code".into(), code.into());
            data.insert("expiresInMinutes".into(), (OTP_TTL.as_secs() / 60).into());
            data.insert("locale".into(), locale.as_str().into());
            self.mail
                .send("otp-code", to, &data)
                .await
                .map_err(AppError::internal)
        })
        .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: requestEmailOtp refuses INVALID_EMAIL, applies otp-ip/otp-email limits and mails otp-code with code, expiresInMinutes, locale"]
    fn request_email_otp_rules() {}
}
