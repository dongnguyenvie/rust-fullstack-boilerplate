package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/profiles/model"
)

// PromptAnswer is one answered prompt; the question text comes from PROFILE_PROMPTS in core.
type PromptAnswer struct {
	Key    string `json:"key"`
	Answer string `json:"answer"`
}

// Lifestyle is PRO-80; nil is "prefer not to say".
type Lifestyle struct {
	Smoking  *enum.Smoking  `json:"smoking" enum:"NEVER,SOCIALLY,REGULARLY,TRYING_TO_QUIT"`
	Drinking *enum.Drinking `json:"drinking" enum:"NEVER,SOBER,SOCIALLY,REGULARLY"`
	Workout  *enum.Workout  `json:"workout" enum:"NEVER,SOMETIMES,OFTEN,EVERY_DAY"`
	Pets     *enum.Pets     `json:"pets" enum:"DOG,CAT,DOG_AND_CAT,OTHER,NONE,WANT_ONE,ALLERGIC"`
	Diet     *enum.Diet     `json:"diet" enum:"OMNIVORE,VEGETARIAN,VEGAN,PESCATARIAN,HALAL,KOSHER,OTHER"`
	Zodiac   *enum.Zodiac   `json:"zodiac" enum:"ARIES,TAURUS,GEMINI,CANCER,LEO,VIRGO,LIBRA,SCORPIO,SAGITTARIUS,CAPRICORN,AQUARIUS,PISCES"`
	Religion *enum.Religion `json:"religion" enum:"AGNOSTIC,ATHEIST,BUDDHIST,CATHOLIC,CHRISTIAN,HINDU,MUSLIM,JEWISH,CAO_DAI,HOA_HAO,SPIRITUAL,OTHER"`
}

// MyProfile is the signed-in member's own profile fields (PRO-30..37) and pause state (PRO-60).
type MyProfile struct {
	Bio        *string          `json:"bio"`
	JobTitle   *string          `json:"jobTitle"`
	Company    *string          `json:"company"`
	School     *string          `json:"school"`
	HeightCm   *int             `json:"heightCm"`
	LookingFor *enum.LookingFor `json:"lookingFor" enum:"LONG_TERM,SHORT_TERM,NEW_FRIENDS,NOT_SURE"`
	Interests  []string         `json:"interests" doc:"Keys of the interest catalog in @repo/core"`
	Lifestyle
	Prompts            []PromptAnswer `json:"prompts" doc:"In display order (PRO-142)"`
	ShowGender         bool           `json:"showGender"`
	ShowRecentlyActive bool           `json:"showRecentlyActive" doc:"DIS-82: show (and see) the recently-active dot"`
	HideAge            bool           `json:"hideAge" doc:"DIS-85: stored; applies only while canHideAgeDistance"`
	HideDistance       bool           `json:"hideDistance"`
	CanHideAgeDistance bool           `json:"canHideAgeDistance" doc:"The member holds HIDE_AGE_DISTANCE now"`
	Incognito          bool           `json:"incognito" doc:"DIS-90: stored; applies only while canGoIncognito"`
	CanGoIncognito     bool           `json:"canGoIncognito" doc:"The member holds INCOGNITO now"`
	Paused             bool           `json:"paused"`
	PausedAt           *time.Time     `json:"pausedAt"`
}

// MyProfile reads the member's own profile.
func (s *Service) MyProfile(ctx context.Context, userID string) (MyProfile, error) {
	m, err := s.member(ctx, userID)
	if err != nil {
		return MyProfile{}, err
	}
	profile, err := s.Store.Profile(ctx, userID)
	if err != nil {
		return MyProfile{}, err
	}
	prompts, err := s.Store.Prompts(ctx, []string{userID})
	if err != nil {
		return MyProfile{}, err
	}
	canHide, err := s.Entitlements.Has(ctx, userID, enum.PaidFeatureHideAgeDistance)
	if err != nil {
		return MyProfile{}, err
	}
	canIncognito, err := s.Entitlements.Has(ctx, userID, enum.PaidFeatureIncognito)
	if err != nil {
		return MyProfile{}, err
	}
	if profile == nil {
		p := model.NewProfile(userID, time.Time{})
		profile = &p
	}
	paused := m.Status == enum.MemberStatusPaused
	out := MyProfile{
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

func toLifestyle(p *model.Profile) Lifestyle {
	if p == nil {
		return Lifestyle{}
	}
	return Lifestyle{
		Smoking: enumPtr[enum.Smoking](p.Smoking), Drinking: enumPtr[enum.Drinking](p.Drinking),
		Workout: enumPtr[enum.Workout](p.Workout), Pets: enumPtr[enum.Pets](p.Pets),
		Diet: enumPtr[enum.Diet](p.Diet), Zodiac: enumPtr[enum.Zodiac](p.Zodiac),
		Religion: enumPtr[enum.Religion](p.Religion),
	}
}

func toPrompts(rows []model.ProfilePrompt) []PromptAnswer {
	out := make([]PromptAnswer, 0, len(rows))
	for _, r := range rows {
		out = append(out, PromptAnswer{Key: r.PromptKey, Answer: r.Answer})
	}
	return out
}

func enumPtr[T ~string](v *string) *T {
	if v == nil {
		return nil
	}
	t := T(*v)
	return &t
}

func nonNil(v []string) []string {
	if v == nil {
		return []string{}
	}
	return v
}
