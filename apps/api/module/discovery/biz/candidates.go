package biz

import (
	"context"
	"slices"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
	"api/module/discovery/port"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
	usersport "api/module/users/port"
)

// CandidateProfiles are the profile reads of discovery (profiles module): the viewer's settings
// and, for a set of members, their own filters and profile.
type CandidateProfiles interface {
	DiscoveryViewer(ctx context.Context, userID string) (profilesport.DiscoveryViewer, error)
	// DiscoveryCandidates are the members among userIDs that have discovery settings.
	DiscoveryCandidates(ctx context.Context, userIDs []string) (map[string]profilesport.DiscoveryCandidate, error)
}

// CandidatePhotos are the approved photos of a set of members (photos module).
type CandidatePhotos interface {
	ApprovedPhotos(ctx context.Context, userIDs []string) (map[string]photosport.ApprovedPhotos, error)
}

// FeatureHolders is the plan check of a whole set of members at once (subscriptions module).
type FeatureHolders interface {
	HoldersOf(ctx context.Context, userIDs []string, f enum.PaidFeature) (map[string]bool, error)
}

// Candidate is a member who passes every rule of one rung (DIS-2..5, DIS-91, DIS-114, DIS-131).
type Candidate struct {
	ID string
	// DistanceKm is from the viewer to the candidate's home, or their passport city while it
	// applies (DIS-114).
	DistanceKm float64
	ActiveAt   time.Time
	// Profile is nil without a profiles row.
	Profile *profilesport.DiscoveryProfile
	// Photos is how many approved photos they have; MainPhotoID the first of them.
	Photos      int
	MainPhotoID string
}

// CandidateQuery is one rung of one viewer.
type CandidateQuery struct {
	Viewer  *ViewerContext
	Filters DeckFilters
	// Exclude are ids already served or otherwise left out, bounded; the DIS-3 exclusions are
	// applied per scanned page in keep.
	Exclude []string
	Theme   *model.ExploreTheme
	// LikedYou are the viewer's unswiped likers: an incognito member still shows to them (DIS-93).
	LikedYou map[string]bool
}

// scanWindow is when the candidates of a scan were last active: since from and, when set, before
// before.
type scanWindow struct{ from, before time.Time }

// scanPage is one page of a scan: the candidates that passed, in the scan's order (nearest first,
// or by blurred nearest distance), and where the next page starts (nil once the rung ran dry).
// Every candidate not read yet comes after next: its order key is at least next.OrderKm, and its
// id is greater when the keys are equal.
type scanPage struct {
	candidates []Candidate
	next       *usersport.DiscoveryCursor
}

// candidateReader is the candidate scan shared by the decks and Top Picks: the users module scans
// the account side nearest first in bounded pages (the bounding box, status, genders, the
// viewer's age range, recency), then the other rules run on that page only, one batch call per
// provider.
type candidateReader struct{ d Deps }

func (r candidateReader) query(q CandidateQuery, w scanWindow) usersport.DiscoveryCandidateQuery {
	v := q.Viewer.Viewer
	return usersport.DiscoveryCandidateQuery{
		ViewerID: v.ID, Lat: v.Lat, Lng: v.Lng, MaxDistanceKm: q.Filters.MaxDistanceKm,
		ViewerGender: v.Gender, InterestedIn: v.InterestedIn, AgeMin: q.Filters.AgeMin, AgeMax: q.Filters.AgeMax,
		AgeOpenEnded: model.AgeOpenEnded, ActiveFrom: w.from, ActiveBefore: w.before, Exclude: q.Exclude,
	}
}

// window is the whole DIS-2 recency window.
func (r candidateReader) window() scanWindow {
	return scanWindow{from: r.d.Clock.Now().AddDate(0, 0, -model.ActiveWithinDays)}
}

// scan reads one page of at most limit account rows after `after` and keeps the candidates; blur
// nil scans nearest first.
func (r candidateReader) scan(ctx context.Context, q CandidateQuery, w scanWindow, blur *usersport.DiscoveryBlur, after *usersport.DiscoveryCursor, limit int) (scanPage, error) {
	uq := r.query(q, w)
	uq.Blur, uq.After, uq.Limit = blur, after, limit
	rows, err := r.d.Members.DiscoveryCandidates(ctx, uq)
	if err != nil {
		return scanPage{}, err
	}
	var page scanPage
	if len(rows) == limit {
		last := rows[len(rows)-1]
		page.next = &usersport.DiscoveryCursor{OrderKm: last.OrderKm, ID: last.ID}
	}
	page.candidates, err = r.keep(ctx, q, rows)
	return page, err
}

// among is the candidates of the rung among ids (the super likers, likers and boosted members).
func (r candidateReader) among(ctx context.Context, q CandidateQuery, ids []string) ([]Candidate, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	uq := r.query(q, r.window())
	uq.Only = ids
	rows, err := r.d.Members.DiscoveryCandidates(ctx, uq)
	if err != nil {
		return nil, err
	}
	return r.keep(ctx, q, rows)
}

// keep applies the rules the account scan cannot: the deck exclusions of the page (DIS-3), their own filters (DIS-4), enough approved
// photos (DIS-2), the Explore theme (DIS-131), the passport city (DIS-114) and incognito (DIS-91).
func (r candidateReader) keep(ctx context.Context, q CandidateQuery, rows []usersport.DiscoveryCandidate) ([]Candidate, error) {
	if len(rows) == 0 {
		return nil, nil
	}
	ids := make([]string, len(rows))
	for i, row := range rows {
		ids[i] = row.ID
	}
	excluded, err := exclusionReader(r).excludedAmong(ctx, q.Viewer.Viewer.ID, ids)
	if err != nil {
		return nil, err
	}
	settings, err := r.d.CandidateProfiles.DiscoveryCandidates(ctx, ids)
	if err != nil {
		return nil, err
	}
	photos, err := r.d.Photos.ApprovedPhotos(ctx, ids)
	if err != nil {
		return nil, err
	}
	var kept []usersport.DiscoveryCandidate
	var travellers, incognito []string
	for _, row := range rows {
		s, ok := settings[row.ID]
		ph := photos[row.ID]
		if excluded[row.ID] || !ok || !ageFits(q.Viewer.Viewer.Age, s) || ph.Count < port.MinApprovedPhotos ||
			!themeMatches(q.Theme, s.Profile, ph.MainID, q.Viewer.Interests) {
			continue
		}
		kept = append(kept, row)
		if row.PassportKm != nil {
			travellers = append(travellers, row.ID)
		}
		if s.Profile != nil && s.Profile.Incognito && !q.LikedYou[row.ID] {
			incognito = append(incognito, row.ID)
		}
	}
	passports, err := r.holders(ctx, travellers, enum.PaidFeaturePassport)
	if err != nil {
		return nil, err
	}
	hidden, err := r.holders(ctx, incognito, enum.PaidFeatureIncognito)
	if err != nil {
		return nil, err
	}
	out := make([]Candidate, 0, len(kept))
	for _, row := range kept {
		s := settings[row.ID]
		km := row.HomeKm
		if passports[row.ID] {
			km = *row.PassportKm
		}
		if hidden[row.ID] || km > float64(q.Filters.MaxDistanceKm) || km > float64(s.MaxDistanceKm) {
			continue
		}
		ph := photos[row.ID]
		out = append(out, Candidate{
			ID: row.ID, DistanceKm: km, ActiveAt: row.ActiveAt, Profile: s.Profile, Photos: ph.Count, MainPhotoID: ph.MainID,
		})
	}
	return out, nil
}

// hiddenIncognito are the members among ids that DIS-91 keeps out of the viewer's deck: incognito,
// holding INCOGNITO, and without a like on the viewer.
func (r candidateReader) hiddenIncognito(ctx context.Context, ids []string, likedYou map[string]bool) (map[string]bool, error) {
	if len(ids) == 0 {
		return map[string]bool{}, nil
	}
	settings, err := r.d.CandidateProfiles.DiscoveryCandidates(ctx, ids)
	if err != nil {
		return nil, err
	}
	var incognito []string
	for _, id := range ids {
		if s, ok := settings[id]; ok && s.Profile != nil && s.Profile.Incognito && !likedYou[id] {
			incognito = append(incognito, id)
		}
	}
	return r.holders(ctx, incognito, enum.PaidFeatureIncognito)
}

// holders is one plan check for the whole set; none without ids.
func (r candidateReader) holders(ctx context.Context, ids []string, f enum.PaidFeature) (map[string]bool, error) {
	if len(ids) == 0 {
		return map[string]bool{}, nil
	}
	return r.d.Holders.HoldersOf(ctx, ids, f)
}

// ageFits is the candidate's own age range on the viewer (DIS-4; AgeOpenEnded is "and over").
func ageFits(viewerAge int, s profilesport.DiscoveryCandidate) bool {
	return viewerAge >= s.AgeMin && (s.AgeMax >= model.AgeOpenEnded || viewerAge <= s.AgeMax)
}

// themeMatches is DIS-131: every set condition of the theme holds; inside InterestsAny / PetsAny
// one match is enough. A candidate without a profile never matches a theme with a condition.
func themeMatches(t *model.ExploreTheme, p *profilesport.DiscoveryProfile, mainPhotoID string, viewerInterests []string) bool {
	if t == nil || (t.LookingFor == "" && !t.Verified && !t.SharedInterests && len(t.InterestsAny) == 0 && len(t.PetsAny) == 0) {
		return true
	}
	if p == nil {
		return false
	}
	if t.LookingFor != "" && (p.LookingFor == nil || *p.LookingFor != string(t.LookingFor)) {
		return false
	}
	if t.Verified && !verifiedBadge(p, mainPhotoID) {
		return false
	}
	if t.SharedInterests && !overlaps(p.Interests, viewerInterests) {
		return false
	}
	if len(t.InterestsAny) > 0 || len(t.PetsAny) > 0 {
		pets := p.Pets != nil && slices.Contains(t.PetsAny, enum.Pets(*p.Pets))
		if !pets && !overlaps(p.Interests, t.InterestsAny) {
			return false
		}
	}
	return true
}

// verifiedBadge is PRO-131: the badge holds only while the main approved photo is one the selfie
// verified.
func verifiedBadge(p *profilesport.DiscoveryProfile, mainPhotoID string) bool {
	return p != nil && p.Verified && mainPhotoID != "" && slices.Contains(p.VerifiedPhotoIDs, mainPhotoID)
}

func overlaps(a, b []string) bool {
	for _, x := range a {
		if slices.Contains(b, x) {
			return true
		}
	}
	return false
}
