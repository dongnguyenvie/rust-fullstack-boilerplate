package storage

import (
	"context"
	"encoding/json"

	"api/common/dbtx"
	"api/module/profiles/biz"
	"api/module/profiles/model"
)

func rawOrNull(r json.RawMessage) json.RawMessage {
	if len(r) == 0 {
		return json.RawMessage("null")
	}
	return r
}

// Export reads the profile part of the member's data export.
func (s *Store) Export(ctx context.Context, userID string) (biz.Export, error) {
	db := dbtx.Conn(ctx, s.db)
	out := biz.Export{Prompts: []biz.ExportPrompt{}, ConnectedAccounts: []biz.ExportConnected{}}
	var profiles []model.Profile
	if err := db.Where("user_id = ?", userID).Limit(1).Find(&profiles).Error; err != nil {
		return out, err
	}
	if len(profiles) > 0 {
		p := profiles[0]
		out.Profile = &biz.ExportProfile{
			Bio: p.Bio, JobTitle: p.JobTitle, Company: p.Company, School: p.School, HeightCm: p.HeightCm,
			LookingFor: p.LookingFor, Interests: append([]string{}, p.Interests...), Smoking: p.Smoking,
			Drinking: p.Drinking, Workout: p.Workout, Pets: p.Pets, Diet: p.Diet, Zodiac: p.Zodiac,
			Religion: p.Religion, ShowGender: p.ShowGender, ShowRecentlyActive: p.ShowRecentlyActive,
			HideAge: p.HideAge, HideDistance: p.HideDistance, Incognito: p.Incognito, PausedAt: p.PausedAt,
			VerifiedAt: p.VerifiedAt, CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt,
		}
	}
	var prompts []model.ProfilePrompt
	if err := db.Where("user_id = ?", userID).Order("position ASC").Find(&prompts).Error; err != nil {
		return out, err
	}
	for _, p := range prompts {
		out.Prompts = append(out.Prompts, biz.ExportPrompt{PromptKey: p.PromptKey, Answer: p.Answer})
	}
	var accounts []model.ConnectedAccount
	if err := db.Where("user_id = ?", userID).Order("created_at ASC").Find(&accounts).Error; err != nil {
		return out, err
	}
	for _, a := range accounts {
		out.ConnectedAccounts = append(out.ConnectedAccounts, biz.ExportConnected{
			Provider: a.Provider, DisplayName: a.DisplayName, TopArtists: rawOrNull(a.TopArtists), Anthem: rawOrNull(a.Anthem), CreatedAt: a.CreatedAt,
		})
	}
	var prefs []model.DiscoveryPreference
	if err := db.Where("user_id = ?", userID).Limit(1).Find(&prefs).Error; err != nil {
		return out, err
	}
	if len(prefs) > 0 {
		p := prefs[0]
		out.DiscoverySettings = &biz.ExportDiscoverySetting{
			MaxDistanceKm: p.MaxDistanceKm, AgeMin: p.AgeMin, AgeMax: p.AgeMax, WidenWhenEmpty: p.WidenWhenEmpty,
			CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt,
		}
	}
	return out, nil
}
