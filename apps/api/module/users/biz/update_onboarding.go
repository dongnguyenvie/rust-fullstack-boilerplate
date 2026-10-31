package biz

import (
	"context"
	"slices"

	"api/internal/enum"
)

// UpdateOnboardingStore is what saving the onboarding steps needs from storage.
type UpdateOnboardingStore interface {
	MyAccountStore
	// UpdateUser sets columns (snake_case) and updated_at.
	UpdateUser(ctx context.Context, id string, fields map[string]any) error
}

// OnboardingInput is a partial save of the name, gender and who-to-meet steps (PRO-2); nil
// fields are left as they are.
type OnboardingInput struct {
	FirstName    *string
	Gender       *enum.Gender
	InterestedIn []enum.Gender
}

// TextArray is a Postgres text[] value; storage turns it into the driver type.
type TextArray []string

func textArray(v []string) TextArray {
	if v == nil {
		return TextArray{}
	}
	return TextArray(v)
}

// UpdateOnboarding saves the given steps; also how they are edited later.
type UpdateOnboarding struct {
	store UpdateOnboardingStore
	me    *MyAccount
}

// NewUpdateOnboarding returns the use case.
func NewUpdateOnboarding(store UpdateOnboardingStore, d Deps) *UpdateOnboarding {
	return &UpdateOnboarding{store: store, me: NewMyAccount(store, d)}
}

// Run saves the steps and returns the account.
func (u *UpdateOnboarding) Run(ctx context.Context, userID string, in OnboardingInput) (Me, error) {
	if _, err := u.me.Member(ctx, userID); err != nil {
		return Me{}, err
	}
	fields := map[string]any{}
	if in.FirstName != nil {
		name, err := cleanFirstName(*in.FirstName)
		if err != nil {
			return Me{}, err
		}
		fields["first_name"] = name
	}
	if in.Gender != nil {
		fields["gender"] = string(*in.Gender)
	}
	if in.InterestedIn != nil {
		var unique []string
		for _, g := range in.InterestedIn {
			if !slices.Contains(unique, string(g)) {
				unique = append(unique, string(g))
			}
		}
		fields["interested_in"] = textArray(unique)
	}
	if len(fields) > 0 {
		if err := u.store.UpdateUser(ctx, userID, fields); err != nil {
			return Me{}, err
		}
	}
	return u.me.Run(ctx, userID)
}
