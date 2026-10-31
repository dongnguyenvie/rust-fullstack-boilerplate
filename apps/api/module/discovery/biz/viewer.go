package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
	usersport "api/module/users/port"
)

// Members are the account reads of discovery (users module): the viewer or a Boost owner, the
// nearest-first candidate scan, who is still listed and the recently active viewers.
type Members interface {
	// DiscoveryMember returns nil for an unknown member.
	DiscoveryMember(ctx context.Context, id string) (*usersport.DiscoveryMember, error)
	DiscoveryCandidates(ctx context.Context, q usersport.DiscoveryCandidateQuery) ([]usersport.DiscoveryCandidate, error)
	ListedAmong(ctx context.Context, ids []string) (map[string]bool, error)
	RecentlyActive(ctx context.Context, since time.Time, after string, limit int) ([]string, error)
}

// Entitlements are the plan values of one member (subscriptions). Quota nil = unlimited.
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
	Quota(ctx context.Context, userID string, kind enum.QuotaKind) (*int, error)
}

// DeckViewer is the viewer side of a candidate scan.
type DeckViewer struct {
	ID           string
	Lat, Lng     float64
	Gender       string
	InterestedIn []string
	// Age on today's date, matched against the candidates' own age range (DIS-4).
	Age int
}

// DeckFilters is one rung of the widen ladder: the viewer's own side of the filters (DIS-4).
type DeckFilters struct {
	MaxDistanceKm  int
	AgeMin, AgeMax int
}

// ViewerContext is who is asking, where they are and their own filters (DIS-1, DIS-24, DIS-113).
type ViewerContext struct {
	Viewer         DeckViewer
	Filters        DeckFilters
	WidenWhenEmpty bool
	Interests      []string
	LookingFor     *string
	// Location owns the deck jitter day (ENG-89); UTC when unknown.
	Location *time.Location
}

// viewerReader builds the viewer context, shared by the decks and Top Picks.
type viewerReader struct{ d Deps }

// context is the viewer context, or nil for a paused member (empty deck, PRO-61).
func (v viewerReader) context(ctx context.Context, viewerID string) (*ViewerContext, error) {
	m, err := v.d.Members.DiscoveryMember(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	if m == nil || m.Status == string(enum.MemberStatusOnboarding) {
		return nil, model.ErrOnboardingRequired
	}
	if m.Status == string(enum.MemberStatusPaused) {
		return nil, nil
	}
	if m.Lat == nil || m.Lng == nil {
		return nil, model.ErrLocationRequired
	}
	if m.Gender == nil || m.Birthday == nil {
		return nil, model.ErrOnboardingRequired
	}
	settings, err := v.d.CandidateProfiles.DiscoveryViewer(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	lat, lng := *m.Lat, *m.Lng
	// DIS-113: while a passport applies, the viewer is at the passport city.
	if m.PassportLat != nil && m.PassportLng != nil {
		ok, err := v.d.Entitlements.Has(ctx, viewerID, enum.PaidFeaturePassport)
		if err != nil {
			return nil, err
		}
		if ok {
			lat, lng = *m.PassportLat, *m.PassportLng
		}
	}
	now := v.d.Clock.Now()
	return &ViewerContext{
		Viewer: DeckViewer{
			ID: viewerID, Lat: lat, Lng: lng, Gender: *m.Gender,
			InterestedIn: m.InterestedIn, Age: AgeOn(*m.Birthday, now),
		},
		Filters:        filtersOf(settings.MaxDistanceKm, settings.AgeMin, settings.AgeMax, *m.Birthday, now),
		WidenWhenEmpty: settings.WidenWhenEmpty == nil || *settings.WidenWhenEmpty,
		Interests:      settings.Interests,
		LookingFor:     settings.LookingFor,
		Location:       Zone(m.TimeZone),
	}, nil
}

// PRO-53 defaults without a stored row: 80 km, own age ± 5 within 18..80.
const (
	defaultDistanceKm = 80
	defaultAgeSpread  = 5
)

func filtersOf(maxKm, ageMin, ageMax *int, birthday, now time.Time) DeckFilters {
	f := DeckFilters{MaxDistanceKm: defaultDistanceKm, AgeMin: model.AgeFloor, AgeMax: model.AgeOpenEnded}
	if maxKm != nil {
		f.MaxDistanceKm = *maxKm
	}
	if ageMin != nil && ageMax != nil {
		f.AgeMin, f.AgeMax = *ageMin, *ageMax
	} else {
		age := AgeOn(birthday, now)
		f.AgeMin = min(model.AgeOpenEnded, max(model.AgeFloor, age-defaultAgeSpread))
		f.AgeMax = min(model.AgeOpenEnded, max(model.AgeFloor, age+defaultAgeSpread))
	}
	return f
}

// AgeOn is the age in whole years on now's date.
func AgeOn(birthday, now time.Time) int {
	age := now.Year() - birthday.Year()
	if now.Month() < birthday.Month() || (now.Month() == birthday.Month() && now.Day() < birthday.Day()) {
		age--
	}
	return age
}

// Zone loads an IANA zone, UTC when empty or unknown.
func Zone(name string) *time.Location {
	if name == "" {
		return time.UTC
	}
	loc, err := time.LoadLocation(name)
	if err != nil {
		return time.UTC
	}
	return loc
}

// Day is the calendar day (YYYY-MM-DD) of t in loc.
func Day(t time.Time, loc *time.Location) string { return t.In(loc).Format(time.DateOnly) }
