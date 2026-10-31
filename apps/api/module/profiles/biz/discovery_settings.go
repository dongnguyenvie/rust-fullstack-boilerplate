package biz

import (
	"context"
	"slices"
	"time"

	"api/internal/enum"
	"api/module/profiles/model"
)

// DiscoverySettings is PRO-50..53; ShowGenders is the member's interestedIn (PRO-52).
type DiscoverySettings struct {
	MaxDistanceKm  int           `json:"maxDistanceKm"`
	AgeMin         int           `json:"ageMin"`
	AgeMax         int           `json:"ageMax" doc:"80 means 80 and over"`
	ShowGenders    []enum.Gender `json:"showGenders" enum:"WOMAN,MAN,NONBINARY"`
	WidenWhenEmpty bool          `json:"widenWhenEmpty"`
}

// UpdateDiscoverySettingsInput is a partial update; ranges are checked here.
type UpdateDiscoverySettingsInput struct {
	MaxDistanceKm  *int
	AgeMin         *int
	AgeMax         *int
	ShowGenders    []enum.Gender
	WidenWhenEmpty *bool
}

// MyDiscoverySettings reads the settings, or the defaults when none are stored yet.
func (s *Service) MyDiscoverySettings(ctx context.Context, userID string) (DiscoverySettings, error) {
	m, err := s.member(ctx, userID)
	if err != nil {
		return DiscoverySettings{}, err
	}
	row, err := s.Store.Discovery(ctx, userID)
	if err != nil {
		return DiscoverySettings{}, err
	}
	if row == nil {
		d := defaultSettings(userID, m.Birthday, s.Clock.Now())
		row = &d
	}
	genders := m.InterestedIn
	if genders == nil {
		genders = []enum.Gender{}
	}
	return DiscoverySettings{
		MaxDistanceKm: row.MaxDistanceKm, AgeMin: row.AgeMin, AgeMax: row.AgeMax,
		ShowGenders: genders, WidenWhenEmpty: row.WidenWhenEmpty,
	}, nil
}

// UpdateDiscoverySettings is PRO-50..52. The genders shown are the member's interestedIn, saved
// through the users module.
func (s *Service) UpdateDiscoverySettings(ctx context.Context, userID string, in UpdateDiscoverySettingsInput) (DiscoverySettings, error) {
	m, err := s.member(ctx, userID)
	if err != nil {
		return DiscoverySettings{}, err
	}
	now := s.Clock.Now()
	current, err := s.Store.Discovery(ctx, userID)
	if err != nil {
		return DiscoverySettings{}, err
	}
	if current == nil {
		d := defaultSettings(userID, m.Birthday, now)
		current = &d
	}
	next := *current
	if in.MaxDistanceKm != nil {
		next.MaxDistanceKm = *in.MaxDistanceKm
	}
	if in.AgeMin != nil {
		next.AgeMin = *in.AgeMin
	}
	if in.AgeMax != nil {
		next.AgeMax = *in.AgeMax
	}
	if in.WidenWhenEmpty != nil {
		next.WidenWhenEmpty = *in.WidenWhenEmpty
	}
	if next.MaxDistanceKm < model.MaxDistanceMinKm || next.MaxDistanceKm > model.MaxDistanceMaxKm {
		return DiscoverySettings{}, model.ErrInvalidDistance
	}
	if next.AgeMin < model.DiscoveryAgeMin || next.AgeMax > model.DiscoveryAgeMax || next.AgeMin > next.AgeMax {
		return DiscoverySettings{}, model.ErrInvalidAgeRange
	}
	next.UpdatedAt = now
	if err := s.Store.SaveDiscovery(ctx, next); err != nil {
		return DiscoverySettings{}, err
	}
	if in.ShowGenders != nil {
		var unique []enum.Gender
		for _, g := range in.ShowGenders {
			if !slices.Contains(unique, g) {
				unique = append(unique, g)
			}
		}
		if err := s.Members.SetInterestedIn(ctx, userID, unique); err != nil {
			return DiscoverySettings{}, err
		}
	}
	return s.MyDiscoverySettings(ctx, userID)
}

// defaultSettings is PRO-51: own age ± 5, clamped to 18–80; the full range when the birthday is
// unknown.
func defaultSettings(userID string, birthday *time.Time, now time.Time) model.DiscoveryPreference {
	lo, hi := model.DiscoveryAgeMin, model.DiscoveryAgeMax
	p := model.DiscoveryPreference{
		UserID: userID, MaxDistanceKm: model.MaxDistanceDefaultKm, AgeMin: lo, AgeMax: hi,
		WidenWhenEmpty: model.WidenWhenEmptyDefault, CreatedAt: now, UpdatedAt: now,
	}
	if birthday != nil {
		age := ageOn(*birthday, now)
		p.AgeMin = min(hi, max(lo, age-model.AgeDefaultSpread))
		p.AgeMax = min(hi, max(lo, age+model.AgeDefaultSpread))
	}
	return p
}
