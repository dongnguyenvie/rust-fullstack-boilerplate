use rb_kernel_core::AppError;
use rb_kernel_core::enums::Locale;
use rb_mod_auth_port::{OtpChallenge, ParsedPhone};

use super::UseCases;
use super::otp::{
    DAY, HOUR, OTP_RESEND_COOLDOWN, OtpLimit, SMS_COUNTRY_DAILY_CAP, SMS_IP_DAILY_CAP,
    SMS_IP_HOURLY_CAP, SMS_NUMBER_DAILY_CAP, SMS_PREFIX_DAILY_CAP, SMS_PREFIX_HOURLY_CAP, hashed,
    seconds,
};
use super::request_email_otp::otp_locale;
use crate::domain::otp_rate_limited;

/// Half a cap, rounded up: where `sms_spike` alerts (Go `half`, ACC-154).
fn half(n: u32) -> u32 {
    n.div_ceil(2)
}

impl UseCases {
    /// Texts a sign-in code to a parsed number (Go `RequestPhoneOtp`, ACC-152..154): the
    /// SMS-pumping caps per client address, number, number prefix and country.
    pub async fn request_phone_otp(
        &self,
        p: &ParsedPhone,
        locale: Locale,
        ip: &str,
    ) -> Result<OtpChallenge, AppError> {
        let ip_hash = hashed(ip);
        let limits = [
            OtpLimit::new(format!("sms-ip-h:{ip_hash}"), SMS_IP_HOURLY_CAP, HOUR),
            OtpLimit::new(format!("sms-ip-d:{ip_hash}"), SMS_IP_DAILY_CAP, DAY),
            OtpLimit::new(
                format!("sms-num:{}", hashed(&p.e164)),
                SMS_NUMBER_DAILY_CAP,
                DAY,
            ),
            OtpLimit::new(
                format!("sms-pre-h:{}", p.prefix),
                SMS_PREFIX_HOURLY_CAP,
                HOUR,
            )
            .alert(
                half(SMS_PREFIX_HOURLY_CAP),
                format!("prefix={} hour", p.prefix),
            ),
            OtpLimit::new(format!("sms-pre-d:{}", p.prefix), SMS_PREFIX_DAILY_CAP, DAY).alert(
                half(SMS_PREFIX_DAILY_CAP),
                format!("prefix={} day", p.prefix),
            ),
            OtpLimit::new(format!("sms-cc:{}", p.country), SMS_COUNTRY_DAILY_CAP, DAY).alert(
                half(SMS_COUNTRY_DAILY_CAP),
                format!("country={} day", p.country),
            ),
        ];
        let vi = otp_locale(locale) == Locale::Vi;
        self.issue_otp(&p.e164, &limits, |code| async move {
            let body = if vi {
                format!("{code} là mã Boilerplate của bạn. Mã có hiệu lực trong 10 phút.")
            } else {
                format!("{code} is your Boilerplate code. It expires in 10 minutes.")
            };
            if let Err(e) = self.sms.send(&p.e164, &body).await {
                tracing::error!(country = %p.country, error = %e, "sms_failed");
                return Err(otp_rate_limited()
                    .with_extra("retryAfterSeconds", seconds(OTP_RESEND_COOLDOWN)));
            }
            Ok(())
        })
        .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: requestPhoneOtp applies the six sms-* caps with sms_spike at half, texts EN/VI bodies, sms_failed is RATE_LIMITED"]
    fn request_phone_otp_rules() {}
}
