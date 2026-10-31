package biz

import (
	"context"

	"api/common/validate"
	"api/internal/enum"
	"api/module/users/model"
)

// RequestEmailChange sends a code to the new address (ACC-47 step 1; the OTP rules apply).
type RequestEmailChange struct {
	d  Deps
	cc contactChange
	me *MyAccount
}

// NewRequestEmailChange returns the use case.
func NewRequestEmailChange(store ContactChangeStore, d Deps) *RequestEmailChange {
	return &RequestEmailChange{d: d, cc: contactChange{store, d}, me: NewMyAccount(store, d)}
}

// Run sends the code.
func (u *RequestEmailChange) Run(ctx context.Context, userID, rawEmail string, locale *enum.Locale, ip string) (ContactChangeRequest, error) {
	email := validate.NormalizeEmail(rawEmail)
	if !validate.Email(email) {
		return ContactChangeRequest{}, model.ErrInvalidEmail
	}
	m, err := u.me.Member(ctx, userID)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := u.cc.assertEmailAvailable(ctx, userID, email); err != nil {
		return ContactChangeRequest{}, err
	}
	c, err := u.d.Accounts.RequestEmailOtp(ctx, email, chosenLocale(locale, m.Locale), ip)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := u.cc.pending().Set(ctx, emailChangeKey(userID), pendingChange{ChallengeID: c.ChallengeID, Value: email}, model.ContactChangeTTL); err != nil {
		return ContactChangeRequest{}, err
	}
	return ContactChangeRequest{ResendAvailableAt: c.ResendAvailableAt, ExpiresAt: u.d.Clock.Now().Add(model.ContactChangeTTL)}, nil
}
