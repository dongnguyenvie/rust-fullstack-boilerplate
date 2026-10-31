package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/profiles/model"
)

// Entitlements answers whether a member holds a paid feature now (subscriptions).
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
}

// MyProfileView is the signed-in member's own profile fields (PRO-30..37) and pause state (PRO-60).
type MyProfileView struct {
	Bio                *string
	JobTitle           *string
	Company            *string
	School             *string
	HeightCm           *int
	LookingFor         *enum.LookingFor
	Interests          []string
	Lifestyle          Lifestyle
	Prompts            []PromptAnswer
	ShowGender         bool
	ShowRecentlyActive bool
	HideAge            bool
	HideDistance       bool
	CanHideAgeDistance bool
	Incognito          bool
	CanGoIncognito     bool
	Paused             bool
	PausedAt           *time.Time
}

// MyProfileStore is what the own-profile read needs from storage.
type MyProfileStore interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
	Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error)
}

// MyProfile reads the member's own profile.
type MyProfile struct {
	store MyProfileStore
	d     Deps
}

// NewMyProfile returns the use case.
func NewMyProfile(store MyProfileStore, d Deps) *MyProfile { return &MyProfile{store: store, d: d} }

// Run reads the member's own profile.
func (u *MyProfile) Run(ctx context.Context, userID string) (MyProfileView, error) {
	m, err := memberOf(ctx, u.d.Members, userID)
	if err != nil {
		return MyProfileView{}, err
	}
	profile, err := u.store.Profile(ctx, userID)
	if err != nil {
		return MyProfileView{}, err
	}
	prompts, err := u.store.Prompts(ctx, []string{userID})
	if err != nil {
		return MyProfileView{}, err
	}
	canHide, err := u.d.Entitlements.Has(ctx, userID, enum.PaidFeatureHideAgeDistance)
	if err != nil {
		return MyProfileView{}, err
	}
	canIncognito, err := u.d.Entitlements.Has(ctx, userID, enum.PaidFeatureIncognito)
	if err != nil {
		return MyProfileView{}, err
	}
	if profile == nil {
		p := model.NewProfile(userID, time.Time{})
		profile = &p
	}
	paused := m.Status == enum.MemberStatusPaused
	out := MyProfileView{
		Bio: profile.Bio, JobTitle: profile.JobTitle, Company: profile.Company, School: profile.School,
		HeightCm: profile.HeightCm, LookingFor: enumPtr[enum.LookingFor](profile.LookingFor),
		Interests: nonNil(profile.Interests), Lifestyle: toLifestyle(profile), Prompts: toPrompts(prompts),
		ShowGender: profile.ShowGender, ShowRecentlyActive: profile.ShowRecentlyActive,
		HideAge: profile.HideAge, HideDistance: profile.HideDistance, CanHideAgeDistance: canHide,
		Incognito: profile.Incognito, CanGoIncognito: canIncognito, Paused: paused,
	}
	if paused {
		out.PausedAt = profile.PausedAt
	}
	return out, nil
}
