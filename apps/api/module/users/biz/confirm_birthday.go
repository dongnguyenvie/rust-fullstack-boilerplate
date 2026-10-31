package biz

import (
	"context"
	"time"

	"api/module/users/model"
)

// ConfirmBirthdayStore is what confirming the birthday needs from storage.
type ConfirmBirthdayStore interface {
	MyAccountStore
	DeleteUnderageStore
	// ConfirmBirthday sets the birthday if none is confirmed yet; false when one was.
	ConfirmBirthday(ctx context.Context, id string, birthday, now time.Time) (bool, error)
}

// ConfirmBirthday is PRO-4 / P1: one-time. Under 18 (or an identity still blocked) deletes the
// account at once and blocks its identities for 365 days.
type ConfirmBirthday struct {
	store ConfirmBirthdayStore
	d     Deps
	me    *MyAccount
	under underage
	purge *DeleteUnderage
}

// NewConfirmBirthday returns the use case.
func NewConfirmBirthday(store ConfirmBirthdayStore, d Deps) *ConfirmBirthday {
	return &ConfirmBirthday{store: store, d: d, me: NewMyAccount(store, d), under: underage{store, d}, purge: NewDeleteUnderage(store, d)}
}

// Run confirms the birthday and returns the account.
func (u *ConfirmBirthday) Run(ctx context.Context, userID, birthday string) (Me, error) {
	m, err := u.me.Member(ctx, userID)
	if err != nil {
		return Me{}, err
	}
	if m.BirthdayConfirmedAt != nil {
		return Me{}, model.ErrBirthdayLocked
	}
	day, err := time.Parse(time.DateOnly, birthday)
	if err != nil {
		return Me{}, model.ErrInvalidBirthday
	}
	now := u.d.Clock.Now()
	age := ageOn(day, now)
	if age < 0 || age > model.MaxMemberAge {
		return Me{}, model.ErrInvalidBirthday
	}
	identities, err := u.d.Identities.Identities(ctx, userID)
	if err != nil {
		return Me{}, err
	}
	blocked, err := u.under.blocked(ctx, identities)
	if err != nil {
		return Me{}, err
	}
	if age < model.MinMemberAge || blocked {
		if err := u.purge.Run(ctx, userID, identities); err != nil {
			return Me{}, err
		}
		return Me{}, model.ErrUnderage
	}
	// The condition makes a concurrent second confirm a no-op instead of a change.
	ok, err := u.store.ConfirmBirthday(ctx, userID, day, now)
	if err != nil {
		return Me{}, err
	}
	if !ok {
		return Me{}, model.ErrBirthdayLocked
	}
	return u.me.Run(ctx, userID)
}
