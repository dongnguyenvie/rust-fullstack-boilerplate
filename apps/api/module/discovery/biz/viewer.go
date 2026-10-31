package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
)

// ViewerRow is what the store reads about a viewer: the user row, the discovery preferences (nil
// fields without a row), the profile and a stored passport.
type ViewerRow struct {
	Status       enum.MemberStatus
	Lat, Lng     *float64
	Gender       *string
	InterestedIn []string
	Birthday     *time.Time
	TimeZone     string
	// Preferences; nil without a discovery_preferences row (PRO-53 defaults then apply).
	MaxDistanceKm  *int
	AgeMin, AgeMax *int
	WidenWhenEmpty *bool
	Interests      []string
	LookingFor     *string
	// A stored passport (DIS-110), applied only while the member holds PASSPORT.
	PassportLat, PassportLng *float64
}

// ViewerStore reads the viewer.
type ViewerStore interface {
	// Viewer returns nil for an unknown member.
	Viewer(ctx context.Context, userID string) (*ViewerRow, error)
}

// DeckViewer is the viewer side of a candidate query.
type DeckViewer struct {
	ID           string
	Lat, Lng     float64
	Gender       string
	InterestedIn []string
	Birthday     time.Time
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

// Viewers builds the viewer context.
type Viewers struct {
	store ViewerStore
	d     Deps
}

// NewViewers returns the viewer reader.
func NewViewers(store ViewerStore, d Deps) *Viewers { return &Viewers{store: store, d: d} }

// Context is the viewer context, or nil for a paused member (empty deck, PRO-61).
func (v *Viewers) Context(ctx context.Context, viewerID string) (*ViewerContext, error) {
	row, err := v.store.Viewer(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	if row == nil || row.Status == enum.MemberStatusOnboarding {
		return nil, model.ErrOnboardingRequired
	}
	if row.Status == enum.MemberStatusPaused {
		return nil, nil
	}
	if row.Lat == nil || row.Lng == nil {
		return nil, model.ErrLocationRequired
	}
	if row.Gender == nil || row.Birthday == nil {
		return nil, model.ErrOnboardingRequired
	}
	lat, lng := *row.Lat, *row.Lng
	// DIS-113: while a passport applies, the viewer is at the passport city.
	if row.PassportLat != nil && row.PassportLng != nil {
		ok, err := v.d.Entitlements.Has(ctx, viewerID, enum.PaidFeaturePassport)
		if err != nil {
			return nil, err
		}
		if ok {
			lat, lng = *row.PassportLat, *row.PassportLng
		}
	}
	return &ViewerContext{
		Viewer: DeckViewer{
			ID: viewerID, Lat: lat, Lng: lng, Gender: *row.Gender,
			InterestedIn: row.InterestedIn, Birthday: *row.Birthday,
		},
		Filters:        filtersOf(row, v.d.Clock.Now()),
		WidenWhenEmpty: row.WidenWhenEmpty == nil || *row.WidenWhenEmpty,
		Interests:      row.Interests,
		LookingFor:     row.LookingFor,
		Location:       Zone(row.TimeZone),
	}, nil
}

// PRO-53 defaults without a stored row: 80 km, own age ± 5 within 18..80.
const (
	defaultDistanceKm = 80
	defaultAgeSpread  = 5
)

func filtersOf(row *ViewerRow, now time.Time) DeckFilters {
	f := DeckFilters{MaxDistanceKm: defaultDistanceKm, AgeMin: model.AgeFloor, AgeMax: model.AgeOpenEnded}
	if row.MaxDistanceKm != nil {
		f.MaxDistanceKm = *row.MaxDistanceKm
	}
	if row.AgeMin != nil && row.AgeMax != nil {
		f.AgeMin, f.AgeMax = *row.AgeMin, *row.AgeMax
	} else if row.Birthday != nil {
		age := AgeOn(*row.Birthday, now)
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
