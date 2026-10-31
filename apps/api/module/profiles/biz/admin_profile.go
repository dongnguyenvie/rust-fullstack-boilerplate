package biz

import (
	"context"
	"time"

	"api/module/profiles/model"
)

// AdminProfileView is the "profile" block of a member's detail page in the admin console
// (ADM-19): the profile fields; the account fields (name, age, gender, locale) are the users
// module's.
type AdminProfileView struct {
	Bio        *string
	JobTitle   *string
	Company    *string
	School     *string
	Interests  []string
	Prompts    []PromptAnswer
	PausedAt   *time.Time
	VerifiedAt *time.Time
	Discovery  *AdminDiscoveryView
}

// AdminDiscoveryView is the stored discovery settings of a member (nil before onboarding).
type AdminDiscoveryView struct {
	MaxDistanceKm int
	AgeMin        int
	AgeMax        int
}

// AdminProfileStore is what the admin block needs from storage.
type AdminProfileStore interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
	Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error)
	Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error)
}

// AdminProfile reads the profile block of a member.
type AdminProfile struct{ store AdminProfileStore }

// NewAdminProfile returns the use case.
func NewAdminProfile(store AdminProfileStore, _ Deps) *AdminProfile {
	return &AdminProfile{store: store}
}

// Run reads the member's profile fields and discovery settings.
func (u *AdminProfile) Run(ctx context.Context, userID string) (AdminProfileView, error) {
	p, err := u.store.Profile(ctx, userID)
	if err != nil {
		return AdminProfileView{}, err
	}
	prompts, err := u.store.Prompts(ctx, []string{userID})
	if err != nil {
		return AdminProfileView{}, err
	}
	d, err := u.store.Discovery(ctx, userID)
	if err != nil {
		return AdminProfileView{}, err
	}
	out := AdminProfileView{Interests: []string{}, Prompts: toPrompts(prompts)}
	if p != nil {
		out.Bio, out.JobTitle, out.Company, out.School = p.Bio, p.JobTitle, p.Company, p.School
		out.Interests, out.PausedAt, out.VerifiedAt = nonNil(p.Interests), p.PausedAt, p.VerifiedAt
	}
	if d != nil {
		out.Discovery = &AdminDiscoveryView{MaxDistanceKm: d.MaxDistanceKm, AgeMin: d.AgeMin, AgeMax: d.AgeMax}
	}
	return out, nil
}
