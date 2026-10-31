package biz

import (
	"context"
	"time"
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

// AdminProfile reads the profile block of a member.
func (s *Service) AdminProfile(ctx context.Context, userID string) (AdminProfile, error) {
	p, err := s.Store.Profile(ctx, userID)
	if err != nil {
		return AdminProfile{}, err
	}
	prompts, err := s.Store.Prompts(ctx, []string{userID})
	if err != nil {
		return AdminProfile{}, err
	}
	d, err := s.Store.Discovery(ctx, userID)
	if err != nil {
		return AdminProfile{}, err
	}
	out := AdminProfile{Interests: []string{}, Prompts: toPrompts(prompts)}
	if p != nil {
		out.Bio, out.JobTitle, out.Company, out.School = p.Bio, p.JobTitle, p.Company, p.School
		out.Interests, out.PausedAt, out.VerifiedAt = nonNil(p.Interests), p.PausedAt, p.VerifiedAt
	}
	if d != nil {
		out.Discovery = &AdminDiscovery{MaxDistanceKm: d.MaxDistanceKm, AgeMin: d.AgeMin, AgeMax: d.AgeMax}
	}
	return out, nil
}
