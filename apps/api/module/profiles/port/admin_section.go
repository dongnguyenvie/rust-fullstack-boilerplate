package port

import (
	"context"
	"time"

	"api/module/profiles/biz"
)

// AdminProfile is the "profile" block of a member's detail page in the admin console (ADM-19):
// the profile fields; the account fields (name, age, gender, locale) are the users module's.
type AdminProfile struct {
	Bio        *string         `json:"bio"`
	JobTitle   *string         `json:"jobTitle"`
	Company    *string         `json:"company"`
	School     *string         `json:"school"`
	Interests  []string        `json:"interests"`
	Prompts    []PromptAnswer  `json:"prompts"`
	PausedAt   *time.Time      `json:"pausedAt"`
	VerifiedAt *time.Time      `json:"verifiedAt"`
	Discovery  *AdminDiscovery `json:"discovery"`
}

// AdminDiscovery is the stored discovery settings of a member (null before onboarding).
type AdminDiscovery struct {
	MaxDistanceKm int `json:"maxDistanceKm"`
	AgeMin        int `json:"ageMin"`
	AgeMax        int `json:"ageMax"`
}

// DetailSection is the "profile" block of a member's detail page in the admin console (the
// admin port's UserDetailSection).
type DetailSection struct{ admin *biz.AdminProfile }

// Section returns the admin detail section.
func (a *Adapter) Section() DetailSection { return DetailSection{admin: a.adminProfile} }

// Name is the key of the section.
func (DetailSection) Name() string { return "profile" }

// Shape is the type of the section.
func (DetailSection) Shape() any { return AdminProfile{} }

// Load reads the member's profile fields and discovery settings.
func (s DetailSection) Load(ctx context.Context, userID string, _ bool) (any, error) {
	v, err := s.admin.Run(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := AdminProfile{
		Bio: v.Bio, JobTitle: v.JobTitle, Company: v.Company, School: v.School, Interests: v.Interests,
		Prompts: PromptAnswersOf(v.Prompts), PausedAt: v.PausedAt, VerifiedAt: v.VerifiedAt,
	}
	if v.Discovery != nil {
		out.Discovery = &AdminDiscovery{MaxDistanceKm: v.Discovery.MaxDistanceKm, AgeMin: v.Discovery.AgeMin, AgeMax: v.Discovery.AgeMax}
	}
	return out, nil
}
