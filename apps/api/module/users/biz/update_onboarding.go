package biz

import (
	"context"
)

// UpdateOnboardingStore is what saving the first name needs from storage.
type UpdateOnboardingStore interface {
	MyAccountStore
	// UpdateUser sets columns (snake_case) and updated_at.
	UpdateUser(ctx context.Context, id string, fields map[string]any) error
}

// OnboardingInput is the save of the first name (ACC-181); a nil field is left as it is.
type OnboardingInput struct {
	FirstName *string
}

// UpdateOnboarding saves the first name; also how it is edited later.
type UpdateOnboarding struct {
	store UpdateOnboardingStore
	me    *MyAccount
}

// NewUpdateOnboarding returns the use case.
func NewUpdateOnboarding(store UpdateOnboardingStore, d Deps) *UpdateOnboarding {
	return &UpdateOnboarding{store: store, me: NewMyAccount(store, d)}
}

// Run saves the name and returns the account.
func (u *UpdateOnboarding) Run(ctx context.Context, userID string, in OnboardingInput) (Me, error) {
	if _, err := u.me.Member(ctx, userID); err != nil {
		return Me{}, err
	}
	if in.FirstName != nil {
		name, err := cleanFirstName(*in.FirstName)
		if err != nil {
			return Me{}, err
		}
		if err := u.store.UpdateUser(ctx, userID, map[string]any{"first_name": name}); err != nil {
			return Me{}, err
		}
	}
	return u.me.Run(ctx, userID)
}
