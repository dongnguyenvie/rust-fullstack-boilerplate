package biz

import (
	"context"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/nyaruka/phonenumbers"

	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// PhoneCountry is a country the phone pickers offer (ACC-151).
type PhoneCountry struct {
	Code string
	// DialCode is the calling code without `+`, e.g. `84`.
	DialCode string
}

// PhoneCountries lists SMS_ALLOWED_COUNTRIES with their calling codes.
func (s *Service) PhoneCountries() []PhoneCountry {
	out := make([]PhoneCountry, 0, len(s.allowedCountries()))
	for _, code := range s.allowedCountries() {
		out = append(out, PhoneCountry{Code: code, DialCode: strconv.Itoa(phonenumbers.GetCountryCodeForRegion(code))})
	}
	return out
}

func (s *Service) allowedCountries() []string {
	if len(s.Settings.AllowedCountries) == 0 {
		return []string{"VN"}
	}
	return s.Settings.AllowedCountries
}

// ParsePhone reads what the client typed (ACC-150, ACC-151); country is the picked country, used
// when the text has no `+`.
func (s *Service) ParsePhone(raw, country string) (port.ParsedPhone, error) {
	num, err := phonenumbers.Parse(strings.TrimSpace(raw), strings.ToUpper(country))
	if err != nil || !phonenumbers.IsValidNumber(num) {
		return port.ParsedPhone{}, model.ErrInvalidPhone
	}
	region := phonenumbers.GetRegionCodeForNumber(num)
	if region == "" || region == "ZZ" {
		return port.ParsedPhone{}, model.ErrInvalidPhone
	}
	if !slices.Contains(s.allowedCountries(), region) {
		return port.ParsedPhone{}, model.ErrPhoneCountryNotAllowed
	}
	national := strconv.FormatUint(num.GetNationalNumber(), 10)
	return port.ParsedPhone{
		E164:    phonenumbers.Format(num, phonenumbers.E164),
		Country: region,
		Prefix:  strconv.Itoa(int(num.GetCountryCode())) + national[:min(4, len(national))],
	}, nil
}

// RequestPhoneOtp texts a sign-in code: the OTP rules plus the SMS-pumping limits (ACC-152..154).
func (s *Service) RequestPhoneOtp(ctx context.Context, phone port.ParsedPhone, locale enum.Locale, ip string) (port.OtpChallenge, error) {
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
	return s.issueOtp(ctx, phone.E164, limits, func(code string) error {
		if err := s.SMS.Send(ctx, phone.E164, smsCodeBody(code, locale)); err != nil {
			// The member can retry after the cooldown; the code is never part of the log line.
			s.Log.ErrorContext(ctx, "sms_failed", "country", phone.Country, "err", err)
			return model.ErrRateLimited.WithExtra("retryAfterSeconds", 60)
		}
		return nil
	})
}

// SendPhoneChangedNotice tells the old number its account moved to another one (ACC-158). Only
// the last 2 digits of the new number are shown; a failure is logged.
func (s *Service) SendPhoneChangedNotice(ctx context.Context, previousE164, newE164 string, locale enum.Locale) {
	tail := newE164[max(0, len(newE164)-2):]
	body := "Your Heart Flint account phone number was changed to one ending in " + tail +
		". If this wasn't you, contact support."
	if locale == enum.LocaleVi {
		body = "Số điện thoại của tài khoản Heart Flint đã được đổi sang số kết thúc bằng " + tail +
			". Nếu không phải bạn, hãy liên hệ hỗ trợ."
	}
	if err := s.SMS.Send(ctx, previousE164, body); err != nil {
		s.Log.WarnContext(ctx, "sms_change_notice_failed", "err", err)
	}
}

func smsCodeBody(code string, locale enum.Locale) string {
	if locale == enum.LocaleVi {
		return code + " là mã Heart Flint của bạn. Mã có hiệu lực trong 10 phút."
	}
	return code + " is your Heart Flint code. It expires in 10 minutes."
}
