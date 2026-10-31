package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
)

// RequestPhoneChange sends a code to the new number: links the first phone or changes it
// (ACC-157, ACC-158 step 1).
type RequestPhoneChange struct {
	d  Deps
	cc contactChange
	me *MyAccount
}

// NewRequestPhoneChange returns the use case.
func NewRequestPhoneChange(store ContactChangeStore, d Deps) *RequestPhoneChange {
	return &RequestPhoneChange{d: d, cc: contactChange{store, d}, me: NewMyAccount(store, d)}
}

// Run sends the code.
func (u *RequestPhoneChange) Run(ctx context.Context, userID, rawPhone, country string, locale *enum.Locale, ip string) (ContactChangeRequest, error) {
	m, err := u.me.Member(ctx, userID)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	phone, err := u.d.Accounts.ParsePhone(rawPhone, country)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := u.cc.assertPhoneAvailable(ctx, userID, phone.E164); err != nil {
		return ContactChangeRequest{}, err
	}
	c, err := u.d.Accounts.RequestPhoneOtp(ctx, phone, chosenLocale(locale, m.Locale), ip)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := u.cc.pending().Set(ctx, phoneChangeKey(userID), pendingChange{ChallengeID: c.ChallengeID, Value: phone.E164}, model.ContactChangeTTL); err != nil {
		return ContactChangeRequest{}, err
	}
	return ContactChangeRequest{ResendAvailableAt: c.ResendAvailableAt, ExpiresAt: u.d.Clock.Now().Add(model.ContactChangeTTL)}, nil
}
