package biz

import (
	"context"

	"api/internal/enum"
)

// UpdateLocaleStore is what setting the language needs from storage.
type UpdateLocaleStore interface {
	UpdateOnboardingStore
}

// UpdateLocale sets the UI and email language.
type UpdateLocale struct {
	store UpdateLocaleStore
	me    *MyAccount
}

// NewUpdateLocale returns the use case.
func NewUpdateLocale(store UpdateLocaleStore, d Deps) *UpdateLocale {
	return &UpdateLocale{store: store, me: NewMyAccount(store, d)}
}

// Run saves the locale and returns the account.
func (u *UpdateLocale) Run(ctx context.Context, userID string, locale enum.Locale) (Me, error) {
	if _, err := u.me.Member(ctx, userID); err != nil {
		return Me{}, err
	}
	if err := u.store.UpdateUser(ctx, userID, map[string]any{"locale": string(locale)}); err != nil {
		return Me{}, err
	}
	return u.me.Run(ctx, userID)
}
