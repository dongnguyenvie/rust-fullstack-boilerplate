package biz

import (
	"context"
	"math"
	"slices"

	"api/common/paging"
	"api/module/discovery/model"
	profilesport "api/module/profiles/port"
)

// Profiles renders public cards (profiles module). Members the viewer may not see (inactive,
// blocked pair) are missing from the result.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]profilesport.PublicProfile, error)
}

// DeckStore is what the decks need from storage.
type DeckStore interface {
	// RunningBoosts are the members whose Boost runs now (DIS-103).
	RunningBoosts(ctx context.Context) ([]string, error)
	// RecordBoostViews is DIS-104: one view on the running Boost of each served member.
	RecordBoostViews(ctx context.Context, userIDs []string) error
}

// DeckCard is a deck card (DIS-13): the public profile and whether this member super liked the
// viewer (DIS-42).
type DeckCard struct {
	Profile       profilesport.PublicProfile
	SuperLikedYou bool
}

// DeckWidened says which of the viewer's own filters were stretched to fill the page (DIS-21).
type DeckWidened struct {
	Distance bool
	Age      bool
}

// DeckPage is one page of the deck or an Explore deck.
type DeckPage struct {
	Cards    []DeckCard
	PageInfo paging.PageInfo
	Widened  *DeckWidened
	// Exhausted: nothing more to show, even after widening (DIS-23).
	Exhausted bool
	// Paused: the viewer is paused, so the deck is empty (PRO-61).
	Paused bool
}

// deckCursor is the opaque deck cursor: the widen step the previous page reached and the jitter
// day (untagged fields: not a wire schema).
type deckCursor struct {
	Step int
	Day  string
}

type rung struct {
	filters  DeckFilters
	distance bool
	age      bool
}

// deckPass is one page being filled: where the pass stands and what it has served.
type deckPass struct {
	vc        *ViewerContext
	theme     *model.ExploreTheme
	ladder    []rung
	day       string
	step      int
	size      int
	skip      map[string]bool
	likers    likerSet
	boostLeft int
	cards     []DeckCard
	usedIDs   []string
}

// deckReader serves the deck and the Explore decks (DIS-1..23, DIS-131), shared by both use cases.
type deckReader struct {
	store      DeckStore
	d          Deps
	viewers    viewerReader
	candidates candidateReader
	exclusions exclusionReader
	served     servedSet
}

func newDeckReader(store DeckStore, d Deps) deckReader {
	return deckReader{
		store: store, d: d, viewers: viewerReader{d: d}, candidates: candidateReader{d: d},
		exclusions: exclusionReader{d: d}, served: servedSet{c: d.Cache, log: d.Log},
	}
}

// page is the next cards; after is the previous page's endCursor, theme "" for the main deck.
func (k deckReader) page(ctx context.Context, viewerID string, first int, after, theme string) (DeckPage, error) {
	size := first
	if size <= 0 {
		size = model.DeckPageDefault
	}
	vc, err := k.viewers.context(ctx, viewerID)
	if err != nil {
		return DeckPage{}, err
	}
	if vc == nil {
		return DeckPage{Cards: []DeckCard{}, PageInfo: deckPageInfo(after, nil), Exhausted: true, Paused: true}, nil
	}
	servedKey := model.ServedKey(viewerID)
	p := &deckPass{vc: vc, ladder: buildLadder(vc.Filters, vc.WidenWhenEmpty), size: min(size, model.DeckPageMax), cards: []DeckCard{}}
	if theme != "" {
		t := model.ExploreThemes[theme]
		p.theme, servedKey = &t, model.ExploreServedKey(viewerID, theme)
	}
	served := k.start(ctx, p, after, servedKey)
	if err := k.prepare(ctx, p, served); err != nil {
		return DeckPage{}, err
	}
	reached, err := k.fill(ctx, p)
	if err != nil {
		return DeckPage{}, err
	}
	return k.finish(ctx, p, after, servedKey, reached)
}

// start reads the cursor: a next page keeps the pass's day and step and its served ids; a first
// page (or a malformed cursor) starts a fresh pass (DIS-11).
func (k deckReader) start(ctx context.Context, p *deckPass, after, servedKey string) []string {
	p.day = Day(k.d.Clock.Now(), p.vc.Location)
	var c deckCursor
	if after != "" && paging.Decode(after, &c) == nil && c.Step >= 0 && c.Day != "" {
		p.day, p.step = c.Day, min(c.Step, len(p.ladder)-1)
		return k.served.ids(ctx, servedKey)
	}
	k.served.reset(ctx, servedKey)
	return nil
}

// prepare reads the exclusions and the likers, and the Boost share of the page (DIS-103).
func (k deckReader) prepare(ctx context.Context, p *deckPass, served []string) error {
	excluded, err := k.exclusions.excluded(ctx, p.vc.Viewer.ID)
	if err != nil {
		return err
	}
	if p.likers, err = k.exclusions.likers(ctx, p.vc.Viewer.ID); err != nil {
		return err
	}
	p.skip = setOf(append(excluded, served...))
	p.boostLeft = max(1, int(math.Floor(float64(p.size)*model.BoostPageShare)))
	return nil
}

// fill walks the ladder from the pass's step until the page is full; it returns the step reached.
func (k deckReader) fill(ctx context.Context, p *deckPass) (int, error) {
	reached := p.step
	for step := p.step; step < len(p.ladder) && len(p.cards) < p.size; step++ {
		reached = step
		// A rung can lose rows to blocks (PublicProfiles); ask again until it runs dry or the page is full.
		for range model.QueryRetries {
			more, err := k.fillRung(ctx, p, p.ladder[step].filters)
			if err != nil {
				return 0, err
			}
			if !more || len(p.cards) >= p.size {
				break
			}
		}
	}
	return reached, nil
}

// fillRung adds one query's cards; more is false once the rung ran dry.
func (k deckReader) fillRung(ctx context.Context, p *deckPass, f DeckFilters) (bool, error) {
	need := p.size - len(p.cards)
	order := deckOrder{store: k.store, candidates: k.candidates, now: k.d.Clock.Now(), viewerID: p.vc.Viewer.ID, day: p.day}
	q := CandidateQuery{Viewer: p.vc, Filters: f, Exclude: keys(p.skip), Theme: p.theme, LikedYou: p.likers.isLiked}
	rows, err := order.rows(ctx, q, p.likers, p.boostLeft, need+5)
	if err != nil || len(rows) == 0 {
		return false, err
	}
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
		p.skip[r.ID] = true
	}
	found, err := k.d.Profiles.PublicProfiles(ctx, p.vc.Viewer.ID, ids)
	if err != nil {
		return false, err
	}
	used := map[string]bool{}
	for _, id := range ids {
		card, ok := found[id]
		switch {
		case ok && len(p.cards) < p.size:
			p.cards = append(p.cards, DeckCard{Profile: card, SuperLikedYou: p.likers.isSuper[id]})
			used[id] = true
			p.usedIDs = append(p.usedIDs, id)
		case ok:
			delete(p.skip, id) // fetched but not used: still unserved
		}
	}
	spent := 0
	for _, r := range rows {
		if r.Boosted && r.BoostRank <= p.boostLeft && used[r.ID] && !p.likers.isSuper[r.ID] {
			spent++
		}
	}
	p.boostLeft = max(0, p.boostLeft-spent)
	return len(rows) >= need+5, nil
}

// finish remembers the served cards, counts the Boost views and builds the page.
func (k deckReader) finish(ctx context.Context, p *deckPass, after, servedKey string, reached int) (DeckPage, error) {
	k.served.add(ctx, servedKey, p.usedIDs)
	if len(p.usedIDs) > 0 {
		if err := k.store.RecordBoostViews(ctx, p.usedIDs); err != nil {
			k.d.Log.WarnContext(ctx, "boost views not counted", "err", err)
		}
	}
	exhausted := len(p.cards) < p.size
	var next *string
	if !exhausted {
		c, err := paging.Encode(deckCursor{Step: reached, Day: p.day})
		if err != nil {
			return DeckPage{}, err
		}
		next = &c
	}
	page := DeckPage{Cards: p.cards, PageInfo: deckPageInfo(after, next), Exhausted: exhausted}
	if r := p.ladder[reached]; len(p.cards) > 0 && (r.distance || r.age) {
		page.Widened = &DeckWidened{Distance: r.distance, Age: r.age}
	}
	return page, nil
}

// deckPageInfo: the deck cursor marks a widen step, not a row, so a page has only an end cursor.
func deckPageInfo(after string, next *string) paging.PageInfo {
	return paging.PageInfo{HasNextPage: next != nil, HasPreviousPage: after != "", EndCursor: next}
}

// buildLadder is DIS-20..22: rung 0 is the viewer's own filters. With widen, distance steps up
// to the cap, then the age range grows by ±2 years at the cap. Genders and the candidate's own
// filters never move.
func buildLadder(base DeckFilters, widen bool) []rung {
	ladder := []rung{{filters: base}}
	if !widen {
		return ladder
	}
	var steps []int
	for _, f := range model.WidenDistanceFactors {
		if d := min(model.MaxDistanceKm, int(math.Round(float64(base.MaxDistanceKm)*f))); d > base.MaxDistanceKm && !slices.Contains(steps, d) {
			steps = append(steps, d)
		}
	}
	if d := model.MaxDistanceKm; d > base.MaxDistanceKm && !slices.Contains(steps, d) {
		steps = append(steps, d)
	}
	slices.Sort(steps)
	for _, d := range steps {
		f := base
		f.MaxDistanceKm = d
		ladder = append(ladder, rung{filters: f, distance: true})
	}
	capDistance := max(base.MaxDistanceKm, model.MaxDistanceKm)
	ageMin := max(model.AgeFloor, base.AgeMin-model.WidenAgeYears)
	ageMax := base.AgeMax
	if base.AgeMax < model.AgeOpenEnded {
		ageMax = min(model.AgeOpenEnded, base.AgeMax+model.WidenAgeYears)
	}
	if ageMin != base.AgeMin || ageMax != base.AgeMax {
		ladder = append(ladder, rung{
			filters:  DeckFilters{MaxDistanceKm: capDistance, AgeMin: ageMin, AgeMax: ageMax},
			distance: capDistance > base.MaxDistanceKm, age: true,
		})
	}
	return ladder
}
