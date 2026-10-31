package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
	"api/module/discovery/port"
	photosport "api/module/photos/port"
)

// LikePreviews are the blurred main photos of members (MAT-27 blur, photos module).
type LikePreviews interface {
	BlurPreview(ctx context.Context, userID string) photosport.LikePreview
}

// TopPicksStore is what today's Top Picks read from storage.
type TopPicksStore interface {
	TopPicksMakerStore
	LiveTopPicks(ctx context.Context, viewerID string, now time.Time) ([]model.TopPick, error)
}

// TopPicksPage is DIS-125: today's Top Picks.
type TopPicksPage struct {
	// Cards are full cards in rank order: every remaining pick with TOP_PICKS, else at most the
	// first one.
	Cards []DeckCard
	// Locked are blurred tiles for the picks that are not cards (no id, name or age).
	Locked []photosport.LikePreview
	// Total is the picks left in today's set.
	Total int
	// Unlocked: the viewer holds TOP_PICKS (DIS-124).
	Unlocked    bool
	RefreshesAt time.Time
	// Paused: the viewer is paused, so there are no picks (PRO-61).
	Paused bool
}

// TopPicks is DIS-123..125: today's set minus everyone who stopped being a candidate; a viewer
// with no live set gets one on demand.
type TopPicks struct {
	store TopPicksStore
	d     Deps
	maker topPicksMaker
	// gate bounds the sets computed inside requests at once.
	gate chan struct{}
}

// NewTopPicks returns the use case.
func NewTopPicks(store TopPicksStore, d Deps) *TopPicks {
	return &TopPicks{store: store, d: d, maker: newTopPicksMaker(store, d), gate: make(chan struct{}, model.TopPicksOnDemandSlots)}
}

// Run is today's page.
func (u *TopPicks) Run(ctx context.Context, viewerID string) (TopPicksPage, error) {
	now := u.d.Clock.Now()
	page := TopPicksPage{Cards: []DeckCard{}, Locked: []photosport.LikePreview{}, RefreshesAt: NextTopPicksRefresh(now)}
	vc, err := u.maker.viewers.context(ctx, viewerID)
	if err != nil {
		return page, err
	}
	if vc == nil {
		page.Paused = true
		return page, nil
	}
	picks, err := u.livePicks(ctx, viewerID, now)
	if err != nil {
		return page, err
	}
	unlocked, err := u.d.Entitlements.Has(ctx, viewerID, enum.PaidFeatureTopPicks)
	if err != nil {
		return page, err
	}
	page.Unlocked = unlocked
	remaining, err := u.stillCandidates(ctx, viewerID, picks)
	if err != nil {
		return page, err
	}
	var open, hidden []string
	for _, p := range picks {
		if !remaining[p.CandidateID] {
			continue
		}
		// DIS-124: without TOP_PICKS only the set's first pick is a card, and only while it remains.
		if unlocked || p.Rank == 1 {
			open = append(open, p.CandidateID)
		} else {
			hidden = append(hidden, p.CandidateID)
		}
	}
	profiles, err := u.d.Profiles.PublicProfiles(ctx, viewerID, open)
	if err != nil {
		return page, err
	}
	for _, id := range open {
		if p, ok := profiles[id]; ok {
			page.Cards = append(page.Cards, DeckCard{Profile: p})
		}
	}
	for _, id := range hidden {
		page.Locked = append(page.Locked, u.d.Previews.BlurPreview(ctx, id))
	}
	page.Total = len(page.Cards) + len(page.Locked)
	return page, nil
}

// livePicks is today's set, computed on demand unless an empty set was just computed.
func (u *TopPicks) livePicks(ctx context.Context, viewerID string, now time.Time) ([]model.TopPick, error) {
	picks, err := u.store.LiveTopPicks(ctx, viewerID, now)
	if err != nil || len(picks) > 0 {
		return picks, err
	}
	if _, empty, err := u.d.Cache.Get(ctx, model.TopPicksEmptyKey(viewerID)); err == nil && empty {
		return picks, nil
	}
	// A burst of first calls must not each scan the members: only TopPicksOnDemandSlots sets are
	// computed in requests at once, over the nearest TopPicksOnDemandPages pages; the rest answer an
	// empty set now and get theirs from a background batch job.
	select {
	case u.gate <- struct{}{}:
		defer func() { <-u.gate }()
	default:
		payload, err := json.Marshal(model.TopPicksBatchJob{ViewerIDs: []string{viewerID}})
		if err == nil {
			_, err = u.d.Jobs.Enqueue(ctx, model.JobTopPicksBatch, payload)
		}
		if err != nil {
			u.d.Log.WarnContext(ctx, "top picks job not queued", "viewer", viewerID, "err", err)
		}
		return nil, nil
	}
	if _, err := u.maker.computeCapped(ctx, viewerID, model.TopPicksOnDemandPages); err != nil {
		return nil, err
	}
	return u.store.LiveTopPicks(ctx, viewerID, now)
}

// stillCandidates is DIS-123: ACTIVE with enough approved photos, and not swiped, blocked,
// matched or hidden by incognito (the deck's exclusions). Filters and distance wait for the next
// set.
func (u *TopPicks) stillCandidates(ctx context.Context, viewerID string, picks []model.TopPick) (map[string]bool, error) {
	if len(picks) == 0 {
		return map[string]bool{}, nil
	}
	ids := make([]string, len(picks))
	for i, p := range picks {
		ids[i] = p.CandidateID
	}
	excluded, err := u.maker.exclusions.excludedAmong(ctx, viewerID, ids)
	if err != nil {
		return nil, err
	}
	l, err := u.maker.exclusions.likers(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	listed, err := u.d.Members.ListedAmong(ctx, ids)
	if err != nil {
		return nil, err
	}
	photos, err := u.d.Photos.ApprovedPhotos(ctx, ids)
	if err != nil {
		return nil, err
	}
	hidden, err := u.maker.candidates.hiddenIncognito(ctx, ids, l.isLiked)
	if err != nil {
		return nil, err
	}
	for _, id := range ids {
		if photos[id].Count < port.MinApprovedPhotos || hidden[id] {
			delete(listed, id)
		}
	}
	for id := range excluded {
		delete(listed, id)
	}
	return listed, nil
}

// NextTopPicksRefresh is DIS-125: the next daily run, TopPicksRefreshHour in TopPicksTimeZone.
func NextTopPicksRefresh(now time.Time) time.Time {
	loc := Zone(model.TopPicksTimeZone)
	local := now.In(loc)
	at := time.Date(local.Year(), local.Month(), local.Day(), model.TopPicksRefreshHour, 0, 0, 0, loc)
	if !at.After(now) {
		at = at.AddDate(0, 0, 1)
	}
	return at.UTC()
}
