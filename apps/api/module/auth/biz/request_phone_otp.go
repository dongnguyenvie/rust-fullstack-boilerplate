package biz

import (
	"context"
	"fmt"
	"time"

	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// RequestPhoneOtp texts a sign-in code: the OTP rules plus the SMS-pumping limits (ACC-152..154).
type RequestPhoneOtp struct {
	d   Deps
	otp otp
}

// NewRequestPhoneOtp returns the use case.
func NewRequestPhoneOtp(d Deps) *RequestPhoneOtp { return &RequestPhoneOtp{d: d, otp: otp{d}} }

// Run texts a code to the number.
func (u *RequestPhoneOtp) Run(ctx context.Context, phone port.ParsedPhone, locale enum.Locale, ip string) (port.OtpChallenge, error) {
	half := func(n int) int { return (n + 1) / 2 }
	day := 24 * time.Hour
	limits := []OtpLimit{
		{Key: "sms-ip-h:" + sha256Hex(ip), Rule: ratelimit.Rule{Limit: model.SMSIPHourlyCap, Window: time.Hour}},
		{Key: "sms-ip-d:" + sha256Hex(ip), Rule: ratelimit.Rule{Limit: model.SMSIPDailyCap, Window: day}},
		{Key: "sms-num:" + sha256Hex(phone.E164), Rule: ratelimit.Rule{Limit: model.SMSNumberDailyCap, Window: day}},
		{
			Key: "sms-pre-h:" + phone.Prefix, Rule: ratelimit.Rule{Limit: model.SMSPrefixHourlyCap, Window: time.Hour},
			AlertAt: half(model.SMSPrefixHourlyCap), AlertLabel: fmt.Sprintf("prefix=%s hour", phone.Prefix),
		},
		{
			Key: "sms-pre-d:" + phone.Prefix, Rule: ratelimit.Rule{Limit: model.SMSPrefixDailyCap, Window: day},
			AlertAt: half(model.SMSPrefixDailyCap), AlertLabel: fmt.Sprintf("prefix=%s day", phone.Prefix),
		},
		{
			Key: "sms-cc:" + phone.Country, Rule: ratelimit.Rule{Limit: model.SMSCountryDailyCap, Window: day},
			AlertAt: half(model.SMSCountryDailyCap), AlertLabel: fmt.Sprintf("country=%s day", phone.Country),
		},
	}
	return u.otp.issue(ctx, phone.E164, limits, func(code string) error {
		if err := u.d.SMS.Send(ctx, phone.E164, smsCodeBody(code, locale)); err != nil {
			// The member can retry after the cooldown; the code is never part of the log line.
			u.d.Log.ErrorContext(ctx, "sms_failed", "country", phone.Country, "err", err)
			return model.ErrRateLimited.WithExtra("retryAfterSeconds", 60)
		}
		return nil
	})
}

func smsCodeBody(code string, locale enum.Locale) string {
	if locale == enum.LocaleVi {
		return code + " là mã Boilerplate của bạn. Mã có hiệu lực trong 10 phút."
	}
	return code + " is your Boilerplate code. It expires in 10 minutes."
}
