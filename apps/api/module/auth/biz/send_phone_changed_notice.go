package biz

import (
	"context"

	"api/internal/enum"
)

// SendPhoneChangedNotice tells the old number its account moved to another one (ACC-158). Only
// the last 2 digits of the new number are shown; a failure is logged.
type SendPhoneChangedNotice struct{ d Deps }

// NewSendPhoneChangedNotice returns the use case.
func NewSendPhoneChangedNotice(d Deps) *SendPhoneChangedNotice { return &SendPhoneChangedNotice{d: d} }

// Run texts the old number.
func (u *SendPhoneChangedNotice) Run(ctx context.Context, previousE164, newE164 string, locale enum.Locale) {
	tail := newE164[max(0, len(newE164)-2):]
	body := "Your Heart Flint account phone number was changed to one ending in " + tail +
		". If this wasn't you, contact support."
	if locale == enum.LocaleVi {
		body = "Số điện thoại của tài khoản Heart Flint đã được đổi sang số kết thúc bằng " + tail +
			". Nếu không phải bạn, hãy liên hệ hỗ trợ."
	}
	if err := u.d.SMS.Send(ctx, previousE164, body); err != nil {
		u.d.Log.WarnContext(ctx, "sms_change_notice_failed", "err", err)
	}
}
