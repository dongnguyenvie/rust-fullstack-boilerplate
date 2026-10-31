package biz

import (
	"context"
	"encoding/json"

	"api/module/profiles/model"
)

// Export is the profile part of the export file (model.Export;
// internal/app/adapters_users.go names it here).
type Export = model.Export

// ExportStore is what the export needs from storage.
type ExportStore interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
	Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error)
	// AccountsOf are the member's connected accounts, oldest first.
	AccountsOf(ctx context.Context, userID string) ([]model.ConnectedAccount, error)
	Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error)
}

// ExportProfile is the profile part of the member's data export (ACC-141, NOL-67).
type ExportProfile struct{ store ExportStore }

// NewExport returns the use case.
func NewExport(store ExportStore, _ Deps) *ExportProfile { return &ExportProfile{store: store} }

func rawOrNull(r json.RawMessage) json.RawMessage {
	if len(r) == 0 {
		return json.RawMessage("null")
	}
	return r
}

// Run reads the profile, prompts, connected accounts (never their tokens) and discovery settings.
func (u *ExportProfile) Run(ctx context.Context, userID string) (Export, error) {
	out := Export{Prompts: []model.ExportPrompt{}, ConnectedAccounts: []model.ExportConnected{}}
	p, err := u.store.Profile(ctx, userID)
	if err != nil {
		return out, err
	}
	if p != nil {
		out.Profile = &model.ExportProfile{
			Bio: p.Bio, JobTitle: p.JobTitle, Company: p.Company, School: p.School, HeightCm: p.HeightCm,
			LookingFor: p.LookingFor, Interests: append([]string{}, p.Interests...), Smoking: p.Smoking,
			Drinking: p.Drinking, Workout: p.Workout, Pets: p.Pets, Diet: p.Diet, Zodiac: p.Zodiac,
			Religion: p.Religion, ShowGender: p.ShowGender, ShowRecentlyActive: p.ShowRecentlyActive,
			HideAge: p.HideAge, HideDistance: p.HideDistance, Incognito: p.Incognito, PausedAt: p.PausedAt,
			VerifiedAt: p.VerifiedAt, CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt,
		}
	}
	prompts, err := u.store.Prompts(ctx, []string{userID})
	if err != nil {
		return out, err
	}
	for _, r := range prompts {
		out.Prompts = append(out.Prompts, model.ExportPrompt{PromptKey: r.PromptKey, Answer: r.Answer})
	}
	accounts, err := u.store.AccountsOf(ctx, userID)
	if err != nil {
		return out, err
	}
	for _, a := range accounts {
		out.ConnectedAccounts = append(out.ConnectedAccounts, model.ExportConnected{
			Provider: a.Provider, DisplayName: a.DisplayName, TopArtists: rawOrNull(a.TopArtists), Anthem: rawOrNull(a.Anthem), CreatedAt: a.CreatedAt,
		})
	}
	d, err := u.store.Discovery(ctx, userID)
	if err != nil {
		return out, err
	}
	if d != nil {
		out.DiscoverySettings = &model.ExportDiscoverySetting{
			MaxDistanceKm: d.MaxDistanceKm, AgeMin: d.AgeMin, AgeMax: d.AgeMax, WidenWhenEmpty: d.WidenWhenEmpty,
			CreatedAt: d.CreatedAt, UpdatedAt: d.UpdatedAt,
		}
	}
	return out, nil
}
