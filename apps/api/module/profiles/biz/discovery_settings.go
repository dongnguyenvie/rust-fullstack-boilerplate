package biz

import (
	"time"

	"api/internal/enum"
	"api/module/profiles/model"
)

// DiscoverySettingsView is PRO-50..53; ShowGenders is the member's interestedIn (PRO-52).
type DiscoverySettingsView struct {
	MaxDistanceKm  int
	AgeMin         int
	AgeMax         int
	ShowGenders    []enum.Gender
	WidenWhenEmpty bool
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
