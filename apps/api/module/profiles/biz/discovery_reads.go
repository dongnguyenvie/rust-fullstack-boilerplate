package biz

import (
	"context"
	"strings"

	"api/module/profiles/model"
)

// DiscoveryViewer is the profiles side of a deck viewer (DIS-4, PRO-50..53): the stored discovery
// settings (nil fields without a row: the PRO-53 defaults apply), the interests and what they look
// for.
type DiscoveryViewer struct {
	MaxDistanceKm  *int
	AgeMin, AgeMax *int
	WidenWhenEmpty *bool
	Interests      []string
	LookingFor     *string
}

// DiscoveryCandidate is the profiles side of a deck candidate: their own filters (DIS-4) and their
// profile, nil without a profiles row.
type DiscoveryCandidate struct {
	MaxDistanceKm  int
	AgeMin, AgeMax int
	Profile        *DiscoveryProfile
}

// DiscoveryProfile is what the Explore themes (DIS-131), incognito (DIS-91) and the Top Picks
// score (DIS-122) read of a candidate's profile.
type DiscoveryProfile struct {
	Incognito  bool
	LookingFor *string
	Interests  []string
	Pets       *string
	// Verified: verified_at is set; the badge also needs the main photo among VerifiedPhotoIDs
	// (PRO-131).
	Verified         bool
	VerifiedPhotoIDs []string
	// Completeness of DIS-122: a bio, a job title, a school, a height, and how many lifestyle
	// answers (smoking, drinking, workout, pets, diet, zodiac, religion) are given.
	HasBio, HasJobTitle, HasSchool, HasHeight bool
	LifestyleAnswers                          int
}

// DiscoveryReadStore is what the discovery reads need from storage.
type DiscoveryReadStore interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
	Profiles(ctx context.Context, userIDs []string) ([]model.Profile, error)
	Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error)
	// DiscoverySettings are the settings rows of userIDs (one query).
	DiscoverySettings(ctx context.Context, userIDs []string) ([]model.DiscoveryPreference, error)
}

// DiscoveryReads answer the discovery module's profile reads, one query per call (ENG-567).
type DiscoveryReads struct{ store DiscoveryReadStore }

// NewDiscoveryReads returns the reads.
func NewDiscoveryReads(store DiscoveryReadStore) *DiscoveryReads {
	return &DiscoveryReads{store: store}
}

// DiscoveryViewer is the viewer's settings and profile; empty without rows.
func (r *DiscoveryReads) DiscoveryViewer(ctx context.Context, userID string) (DiscoveryViewer, error) {
	var v DiscoveryViewer
	settings, err := r.store.Discovery(ctx, userID)
	if err != nil {
		return v, err
	}
	if settings != nil {
		v.MaxDistanceKm, v.AgeMin, v.AgeMax = &settings.MaxDistanceKm, &settings.AgeMin, &settings.AgeMax
		v.WidenWhenEmpty = &settings.WidenWhenEmpty
	}
	p, err := r.store.Profile(ctx, userID)
	if err != nil || p == nil {
		return v, err
	}
	v.Interests, v.LookingFor = p.Interests, p.LookingFor
	return v, nil
}

// DiscoveryCandidates are the candidates among userIDs that have discovery settings (a member
// without a settings row is never a candidate), with their profile.
func (r *DiscoveryReads) DiscoveryCandidates(ctx context.Context, userIDs []string) (map[string]DiscoveryCandidate, error) {
	out := map[string]DiscoveryCandidate{}
	if len(userIDs) == 0 {
		return out, nil
	}
	settings, err := r.store.DiscoverySettings(ctx, userIDs)
	if err != nil || len(settings) == 0 {
		return out, err
	}
	ids := make([]string, len(settings))
	for i, s := range settings {
		ids[i] = s.UserID
		out[s.UserID] = DiscoveryCandidate{MaxDistanceKm: s.MaxDistanceKm, AgeMin: s.AgeMin, AgeMax: s.AgeMax}
	}
	profiles, err := r.store.Profiles(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range profiles {
		p := &profiles[i]
		c := out[p.UserID]
		c.Profile = discoveryProfileOf(p)
		out[p.UserID] = c
	}
	return out, nil
}

func discoveryProfileOf(p *model.Profile) *DiscoveryProfile {
	lifestyle := 0
	for _, v := range []*string{p.Smoking, p.Drinking, p.Workout, p.Pets, p.Diet, p.Zodiac, p.Religion} {
		if v != nil {
			lifestyle++
		}
	}
	return &DiscoveryProfile{
		Incognito: p.Incognito, LookingFor: p.LookingFor, Interests: p.Interests, Pets: p.Pets,
		Verified: p.VerifiedAt != nil, VerifiedPhotoIDs: p.VerifiedPhotoIDs,
		HasBio: p.Bio != nil && strings.Trim(*p.Bio, " ") != "", HasJobTitle: p.JobTitle != nil,
		HasSchool: p.School != nil, HasHeight: p.HeightCm != nil, LifestyleAnswers: lifestyle,
	}
}
