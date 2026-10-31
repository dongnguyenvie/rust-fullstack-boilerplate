package port

import (
	"context"
	"time"
)

// DiscoveryMember is the account part of a deck viewer or a Boost owner (DIS-1, DIS-113, DIS-100):
// status, home location, the genders, the birthday, the zone and a stored passport city.
type DiscoveryMember struct {
	Status       string
	Lat, Lng     *float64
	Gender       *string
	InterestedIn []string
	Birthday     *time.Time
	TimeZone     string
	// PassportLat / PassportLng are the stored passport city (DIS-110); whether it applies is the
	// plan's call (DIS-113, DIS-115).
	PassportLat, PassportLng *float64
}

// DiscoveryCandidateQuery is the account side of one deck rung (DIS-2, DIS-4, DIS-114): ACTIVE,
// onboarded, not the viewer, outside Exclude, genders both ways, the candidate's age in
// [AgeMin, AgeMax] (AgeMax >= AgeOpenEnded is open), active in [ActiveFrom, ActiveBefore), and the
// home or the passport city within MaxDistanceKm of (Lat, Lng). With Only set, only those ids.
type DiscoveryCandidateQuery struct {
	ViewerID       string
	Lat, Lng       float64
	MaxDistanceKm  int
	ViewerGender   string
	InterestedIn   []string
	AgeMin, AgeMax int
	AgeOpenEnded   int
	ActiveFrom     time.Time
	// ActiveBefore is open when zero.
	ActiveBefore time.Time
	Exclude      []string
	Only         []string
	// After pages by (NearestKm, ID): rows strictly after it; nil starts at the nearest.
	After *DiscoveryCursor
	// Limit 0 is no limit (Only queries).
	Limit int
}

// DiscoveryCursor is the keyset of a candidate scan.
type DiscoveryCursor struct {
	NearestKm float64
	ID        string
}

// DiscoveryCandidate is one candidate of a scan, nearest first: the distance of the home and of
// a stored passport city (nil without one) and when they were last active.
type DiscoveryCandidate struct {
	ID         string
	HomeKm     float64
	PassportKm *float64
	// NearestKm is the smaller of the two: the deck distance is never below it.
	NearestKm float64
	ActiveAt  time.Time
}

// DiscoveryReadStore is the member reads behind DiscoveryReads (the users storage).
type DiscoveryReadStore interface {
	DiscoveryMember(ctx context.Context, id string) (*DiscoveryMember, error)
	DiscoveryCandidates(ctx context.Context, q DiscoveryCandidateQuery) ([]DiscoveryCandidate, error)
	ListedAmong(ctx context.Context, ids []string) (map[string]bool, error)
	RecentlyActive(ctx context.Context, since time.Time, after string, limit int) ([]string, error)
}

// DiscoveryReads answers the discovery module's member reads, one query per call (ENG-567). They
// join the transaction ctx carries (ENG-489).
type DiscoveryReads struct{ store DiscoveryReadStore }

// NewDiscoveryReads wraps the store.
func NewDiscoveryReads(s DiscoveryReadStore) *DiscoveryReads { return &DiscoveryReads{store: s} }

// DiscoveryMember is the member, or nil for an unknown id.
func (r *DiscoveryReads) DiscoveryMember(ctx context.Context, id string) (*DiscoveryMember, error) {
	return r.store.DiscoveryMember(ctx, id)
}

// DiscoveryCandidates scans one rung's candidates nearest first (DIS-2..5).
func (r *DiscoveryReads) DiscoveryCandidates(ctx context.Context, q DiscoveryCandidateQuery) ([]DiscoveryCandidate, error) {
	return r.store.DiscoveryCandidates(ctx, q)
}

// ListedAmong is the set of ids that are ACTIVE and not deleted (DIS-123).
func (r *DiscoveryReads) ListedAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	if len(ids) == 0 {
		return map[string]bool{}, nil
	}
	return r.store.ListedAmong(ctx, ids)
}

// RecentlyActive pages the onboarded ACTIVE members with a location active since `since`, by id
// after `after` (DIS-120).
func (r *DiscoveryReads) RecentlyActive(ctx context.Context, since time.Time, after string, limit int) ([]string, error) {
	return r.store.RecentlyActive(ctx, since, after, limit)
}
