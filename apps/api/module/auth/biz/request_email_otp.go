package biz

import (
	"context"
	"time"

	"api/common/validate"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// RequestEmailOtp mails a sign-in code (ACC-1..11).
type RequestEmailOtp struct {
	d   Deps
	otp otp
}

// NewRequestEmailOtp returns the use case.
func NewRequestEmailOtp(d Deps) *RequestEmailOtp { return &RequestEmailOtp{d: d, otp: otp{d}} }

// Run mails a code to the address.
func (u *RequestEmailOtp) Run(ctx context.Context, rawEmail string, locale enum.Locale, ip string) (port.OtpChallenge, error) {
	email := validate.NormalizeEmail(rawEmail)
	if !validate.Email(email) {
		return port.OtpChallenge{}, model.ErrInvalidEmail
	}
	limits := []OtpLimit{
		{Key: "otp-ip:" + sha256Hex(ip), Rule: ratelimit.Rule{Limit: model.OTPPerIPPerHour, Window: time.Hour}},
		{Key: "otp-email:" + sha256Hex(email), Rule: ratelimit.Rule{Limit: model.OTPPerEmailPerDay, Window: 24 * time.Hour}},
	}
	return u.otp.issue(ctx, email, limits, func(code string) error {
		return u.d.Mail.Send(ctx, "otp-code", email, map[string]any{
			"code": code, "expiresInMinutes": int(model.OTPTTL.Minutes()), "locale": string(otpLocale(locale)),
		})
	})
}

func otpLocale(l enum.Locale) enum.Locale {
	if l == enum.LocaleVi {
		return enum.LocaleVi
	}
	return enum.LocaleEn
}
