package biz

import (
	"context"
	"encoding/json"
	"math"
	"slices"

	"api/common/paging"
	"api/module/discovery/model"
)

// CandidateQuery is what every candidate query shares: the viewer, one rung of filters and the
// exclusions (DIS-2..5), and an optional Explore theme (DIS-131).
type CandidateQuery struct {
	Viewer          DeckViewer
	Filters         DeckFilters
	ExcludeIDs      []string
	PassportPlans   []string
	Theme           *model.ExploreTheme
	ViewerInterests []string
}

// DeckQuery orders the candidates of one rung (DIS-10, DIS-42, DIS-103).
type DeckQuery struct {
	CandidateQuery
	LikedYouIDs      []string
	SuperLikedYouIDs []string
	BoostedCap       int
	Day              string
	Limit            int
}

// DeckRow is one candidate of a deck query.
type DeckRow struct {
	ID         string
	DistanceKm float64
	Boosted    bool
	BoostRank  int
}

// DeckStore runs the candidate queries.
type DeckStore interface {
	ViewerStore
	Deck(ctx context.Context, q DeckQuery) ([]DeckRow, error)
	// RecordBoostViews is DIS-104: one view on the running Boost of each served member.
	RecordBoostViews(ctx context.Context, userIDs []string) error
}

// DeckCard is a deck card (DIS-13): the public profile and whether this member super liked the
// viewer (DIS-42).
type DeckCard struct {
	Profile       json.RawMessage `json:"profile" doc:"The member's public profile (PublicProfile of the profiles module)"`
	SuperLikedYou bool            `json:"superLikedYou"`
}

// DeckWidened says which of the viewer's own filters were stretched to fill the page (DIS-21).
type DeckWidened struct {
	Distance bool `json:"distance"`
	Age      bool `json:"age"`
}

// DeckPage is the body of discoveryDeck and exploreDeck.
type DeckPage struct {
	Cards    []DeckCard      `json:"cards"`
	PageInfo paging.PageInfo `json:"pageInfo" doc:"endCursor goes back as after; hasNextPage is false once the deck is exhausted"`
	Widened  *DeckWidened    `json:"widened"`
	// Exhausted: nothing more to show, even after widening (DIS-23).
	Exhausted bool `json:"exhausted" doc:"Nothing more to show, even after widening (DIS-23)"`
	Paused    bool `json:"paused" doc:"The viewer is paused: empty deck, no swiping (PRO-61)"`
}

// deckCursor is the opaque deck cursor: the widen step the previous page reached and the jitter day.
type deckCursor struct {
	Step int    `json:"step"`
	Day  string `json:"day"`
}

// Deck serves the card deck and the Explore decks.
type Deck struct {
	store      DeckStore
	viewers    *Viewers
	exclusions *Exclusions
	served     *servedSet
	d          Deps
}

// NewDeck returns the deck.
func NewDeck(store DeckStore, viewers *Viewers, exclusions *Exclusions, d Deps) *Deck {
	return &Deck{store: store, viewers: viewers, exclusions: exclusions, served: &servedSet{c: d.Cache, log: d.Log}, d: d}
}

// Deck is DIS-1..5: the next cards. after is the previous page's endCursor.
func (k *Deck) Deck(ctx context.Context, viewerID string, first int, after string) (DeckPage, error) {
	return k.serve(ctx, viewerID, first, after, "")
}

// Explore is DIS-131: the deck with one Explore theme's filter; served ids are per theme.
func (k *Deck) Explore(ctx context.Context, viewerID, theme string, first int, after string) (DeckPage, error) {
	if _, ok := model.ExploreThemes[theme]; !ok {
		return DeckPage{}, model.ErrThemeNotFound
	}
	return k.serve(ctx, viewerID, first, after, theme)
}

type rung struct {
	filters  DeckFilters
	distance bool
	age      bool
}

func (k *Deck) serve(ctx context.Context, viewerID string, first int, after, theme string) (DeckPage, error) {
	size := first
	if size <= 0 {
		size = model.DeckPageDefault
	}
	size = min(size, model.DeckPageMax)
	vc, err := k.viewers.Context(ctx, viewerID)
	if err != nil {
		return DeckPage{}, err
	}
	if vc == nil {
		return DeckPage{Cards: []DeckCard{}, PageInfo: deckPageInfo(after, nil), Exhausted: true, Paused: true}, nil
	}
	var themeFilter *model.ExploreTheme
	servedKey := model.ServedKey(viewerID)
	if theme != "" {
		t := model.ExploreThemes[theme]
		themeFilter, servedKey = &t, model.ExploreServedKey(viewerID, theme)
	}
	ladder := buildLadder(vc.Filters, vc.WidenWhenEmpty)

	var cursor *deckCursor
	if after != "" {
		var c deckCursor
		// A malformed cursor starts the deck over.
		if paging.Decode(after, &c) == nil && c.Step >= 0 && c.Day != "" {
			cursor = &c
		}
	}
	day := Day(k.d.Clock.Now(), vc.Location)
	step := 0
	var served []string
	if cursor != nil {
		day, step = cursor.Day, min(cursor.Step, len(ladder)-1)
		served = k.served.ids(ctx, servedKey)
	} else {
		// DIS-11: a first page starts a fresh pass.
		k.served.reset(ctx, servedKey)
	}
	excluded, err := k.exclusions.ExcludedUserIDs(ctx, viewerID)
	if err != nil {
		return DeckPage{}, err
	}
	likedYou, err := k.exclusions.LikedViewerIDs(ctx, viewerID)
	if err != nil {
		return DeckPage{}, err
	}
	superLikedYou, err := k.exclusions.SuperLikedViewerIDs(ctx, viewerID)
	if err != nil {
		return DeckPage{}, err
	}
	skip := map[string]bool{}
	for _, id := range append(excluded, served...) {
		skip[id] = true
	}
	superLiked := map[string]bool{}
	for _, id := range superLikedYou {
		superLiked[id] = true
	}
	// DIS-103: boosted members may lead at most this many cards of the page.
	boostedLeft := max(1, int(math.Floor(float64(size)*model.BoostPageShare)))

	cards := []DeckCard{}
	used := map[string]bool{}
	var usedIDs []string
	reached := step
	for ; step < len(ladder) && len(cards) < size; step++ {
		reached = step
		// A rung can lose rows to blocks (PublicProfiles); ask again until it runs dry or the page is full.
		for range model.QueryRetries {
			if len(cards) >= size {
				break
			}
			need := size - len(cards)
			rows, err := k.store.Deck(ctx, DeckQuery{
				CandidateQuery: CandidateQuery{
					Viewer: vc.Viewer, Filters: ladder[step].filters, ExcludeIDs: keys(skip),
					PassportPlans: model.PassportPlans, Theme: themeFilter, ViewerInterests: vc.Interests,
				},
				LikedYouIDs: likedYou, SuperLikedYouIDs: superLikedYou, BoostedCap: boostedLeft,
				Day: day, Limit: need + 5,
			})
			if err != nil {
				return DeckPage{}, err
			}
			if len(rows) == 0 {
				break
			}
			ids := make([]string, len(rows))
			for i, r := range rows {
				ids[i] = r.ID
				skip[r.ID] = true
			}
			found, err := k.d.Profiles.PublicProfiles(ctx, viewerID, ids)
			if err != nil {
				return DeckPage{}, err
			}
			for _, id := range ids {
				card, ok := found[id]
				switch {
				case ok && len(cards) < size:
					cards = append(cards, DeckCard{Profile: card.Card, SuperLikedYou: superLiked[id]})
					used[id] = true
					usedIDs = append(usedIDs, id)
				case ok:
					delete(skip, id) // fetched but not used: still unserved
				}
			}
			spent := 0
			for _, r := range rows {
				if r.Boosted && r.BoostRank <= boostedLeft && used[r.ID] && !superLiked[r.ID] {
					spent++
				}
			}
			boostedLeft = max(0, boostedLeft-spent)
			if len(rows) < need+5 {
				break
			}
		}
	}

	k.served.add(ctx, servedKey, usedIDs)
	if len(usedIDs) > 0 {
		if err := k.store.RecordBoostViews(ctx, usedIDs); err != nil {
			k.d.Log.WarnContext(ctx, "boost views not counted", "err", err)
		}
	}
	r := ladder[reached]
	exhausted := len(cards) < size
	var next *string
	if !exhausted {
		c, err := paging.Encode(deckCursor{Step: reached, Day: day})
		if err != nil {
			return DeckPage{}, err
		}
		next = &c
	}
	page := DeckPage{Cards: cards, PageInfo: deckPageInfo(after, next), Exhausted: exhausted}
	if len(cards) > 0 && (r.distance || r.age) {
		page.Widened = &DeckWidened{Distance: r.distance, Age: r.age}
	}
	return page, nil
}

// MyCardPreview is PRO-40: the viewer's own card as the deck renders it, distance fixed to 1 km
// (none where other viewers get none), never super liked.
func (k *Deck) MyCardPreview(ctx context.Context, viewerID string) (DeckCard, error) {
	found, err := k.d.Profiles.PublicProfiles(ctx, viewerID, []string{viewerID})
	if err != nil {
		return DeckCard{}, err
	}
	card, ok := found[viewerID]
	if !ok {
		return DeckCard{}, model.ErrOnboardingRequired
	}
	if card.DistanceKm != nil {
		card = card.WithDistance(model.PreviewDistanceKm)
	}
	return DeckCard{Profile: card.Card}, nil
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
	var distances []int
	for _, f := range model.WidenDistanceFactors {
		distances = append(distances, int(math.Round(float64(base.MaxDistanceKm)*f)))
	}
	distances = append(distances, model.MaxDistanceKm)
	var steps []int
	for _, d := range distances {
		d = min(model.MaxDistanceKm, d)
		if d > base.MaxDistanceKm && !slices.Contains(steps, d) {
			steps = append(steps, d)
		}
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

func keys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}
