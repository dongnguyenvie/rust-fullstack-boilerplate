package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
)

// TopPicksQuery scores the viewer's candidates at rung 0 (DIS-121, DIS-122).
type TopPicksQuery struct {
	CandidateQuery
	ViewerLookingFor *string
	// Day is the TOP_PICKS zone day seeding the tie-break (ENG-89).
	Day   string
	Limit int
}

// TopPickRow is one scored candidate.
type TopPickRow struct {
	ID    string
	Score float64
}

// TopPicksStore persists the daily sets.
type TopPicksStore interface {
	ViewerStore
	TopPicks(ctx context.Context, q TopPicksQuery) ([]TopPickRow, error)
	// ActiveViewers pages the members active since `since` with a location, by id after `after`.
	ActiveViewers(ctx context.Context, since time.Time, after string, limit int) ([]string, error)
	ReplaceTopPicks(ctx context.Context, viewerID string, picks []model.TopPick) error
	DeleteExpiredTopPicks(ctx context.Context, now time.Time) error
	LiveTopPicks(ctx context.Context, viewerID string, now time.Time) ([]model.TopPick, error)
	// StillListed is DIS-123: the ids that are active, not deleted and have enough approved photos.
	StillListed(ctx context.Context, ids []string, minPhotos int) (map[string]bool, error)
	PurgeTopPicks(ctx context.Context, userID string) error
}

// LockedPick is a blurred tile with no identity (MAT-27 blur).
type LockedPick struct {
	ImageURL *string `json:"imageUrl"`
}

// TopPicksPage is DIS-125: today's Top Picks.
type TopPicksPage struct {
	Cards       []DeckCard   `json:"cards" doc:"Full cards in rank order: every remaining pick with TOP_PICKS, else at most the first one"`
	Locked      []LockedPick `json:"locked" doc:"Blurred tiles for the picks that are not cards (no id, name or age)"`
	Total       int          `json:"total" doc:"Picks left in today's set"`
	Unlocked    bool         `json:"unlocked" doc:"Holds TOP_PICKS (DIS-124)"`
	RefreshesAt time.Time    `json:"refreshesAt" doc:"Next daily refresh"`
	Paused      bool         `json:"paused" doc:"The viewer is paused: no picks (PRO-61)"`
}

// TopPicks are DIS-120..126: a daily set per member, scored over the same candidates as the deck
// at rung 0. The daily job fans out into batches; a viewer with no live set gets one on demand.
type TopPicks struct {
	store      TopPicksStore
	viewers    *Viewers
	exclusions *Exclusions
	d          Deps
}

// NewTopPicks returns the Top Picks use cases.
func NewTopPicks(store TopPicksStore, viewers *Viewers, exclusions *Exclusions, d Deps) *TopPicks {
	return &TopPicks{store: store, viewers: viewers, exclusions: exclusions, d: d}
}

// BatchPayload is the payload of discovery.top-picks-batch.
type BatchPayload struct {
	ViewerIDs []string `json:"viewerIds"`
}

// RunDaily is DIS-120: one batch job per TopPicksBatchSize recently active members.
func (t *TopPicks) RunDaily(ctx context.Context) (int, error) {
	now := t.d.Clock.Now()
	since := now.AddDate(0, 0, -model.TopPicksActiveDays)
	after, total := "", 0
	for {
		ids, err := t.store.ActiveViewers(ctx, since, after, model.TopPicksBatchSize)
		if err != nil {
			return total, err
		}
		if len(ids) == 0 {
			break
		}
		payload, err := json.Marshal(BatchPayload{ViewerIDs: ids})
		if err != nil {
			return total, err
		}
		if _, err := t.d.Jobs.Enqueue(ctx, model.JobTopPicksBatch, payload); err != nil {
			return total, err
		}
		total += len(ids)
		after = ids[len(ids)-1]
		if len(ids) < model.TopPicksBatchSize {
			break
		}
	}
	// Sets nobody will read again; live sets are replaced per viewer.
	return total, t.store.DeleteExpiredTopPicks(ctx, now)
}

// RunBatch computes the set of each viewer; one failure does not fail the batch.
func (t *TopPicks) RunBatch(ctx context.Context, viewerIDs []string) int {
	made := 0
	for _, id := range viewerIDs {
		n, err := t.Compute(ctx, id)
		if err != nil {
			t.d.Log.WarnContext(ctx, "top picks skipped", "viewer", id, "err", err)
			continue
		}
		if n > 0 {
			made++
		}
	}
	return made
}

// Compute is DIS-121, DIS-122: replaces the viewer's set; returns how many picks were stored.
func (t *TopPicks) Compute(ctx context.Context, viewerID string) (int, error) {
	now := t.d.Clock.Now()
	vc, err := t.viewers.Context(ctx, viewerID)
	if err != nil {
		return 0, err
	}
	if vc == nil {
		return 0, t.store.ReplaceTopPicks(ctx, viewerID, nil)
	}
	excluded, err := t.exclusions.ExcludedUserIDs(ctx, viewerID)
	if err != nil {
		return 0, err
	}
	likedYou, err := t.exclusions.LikedViewerIDs(ctx, viewerID)
	if err != nil {
		return 0, err
	}
	rows, err := t.store.TopPicks(ctx, TopPicksQuery{
		CandidateQuery: CandidateQuery{
			Viewer: vc.Viewer, Filters: vc.Filters, ExcludeIDs: unique(excluded, likedYou),
			PassportPlans: model.PassportPlans, ViewerInterests: vc.Interests,
		},
		ViewerLookingFor: vc.LookingFor,
		Day:              Day(now, Zone(model.TopPicksTimeZone)),
		Limit:            model.TopPicksDailySize,
	})
	if err != nil {
		return 0, err
	}
	expires := now.Add(model.TopPicksTTL)
	picks := make([]model.TopPick, len(rows))
	for i, r := range rows {
		picks[i] = model.TopPick{ViewerID: viewerID, CandidateID: r.ID, Rank: i + 1, Score: r.Score, CreatedAt: now, ExpiresAt: expires}
	}
	if err := t.store.ReplaceTopPicks(ctx, viewerID, picks); err != nil {
		return 0, err
	}
	if len(rows) == 0 {
		if err := t.d.Cache.Set(ctx, model.TopPicksEmptyKey(viewerID), []byte("1"), model.TopPicksEmptyTTL); err != nil {
			t.d.Log.WarnContext(ctx, "top picks empty marker not saved", "err", err)
		}
	}
	return len(rows), nil
}

// Page is DIS-123..125: today's set minus everyone who stopped being a candidate.
func (t *TopPicks) Page(ctx context.Context, viewerID string) (TopPicksPage, error) {
	now := t.d.Clock.Now()
	page := TopPicksPage{Cards: []DeckCard{}, Locked: []LockedPick{}, RefreshesAt: NextTopPicksRefresh(now)}
	vc, err := t.viewers.Context(ctx, viewerID)
	if err != nil {
		return page, err
	}
	if vc == nil {
		page.Paused = true
		return page, nil
	}
	picks, err := t.store.LiveTopPicks(ctx, viewerID, now)
	if err != nil {
		return page, err
	}
	if len(picks) == 0 {
		_, empty, err := t.d.Cache.Get(ctx, model.TopPicksEmptyKey(viewerID))
		if err != nil {
			empty = false
		}
		if !empty {
			if _, err := t.Compute(ctx, viewerID); err != nil {
				return page, err
			}
			if picks, err = t.store.LiveTopPicks(ctx, viewerID, now); err != nil {
				return page, err
			}
		}
	}
	unlocked, err := t.d.Entitlements.Has(ctx, viewerID, enum.PaidFeatureTopPicks)
	if err != nil {
		return page, err
	}
	page.Unlocked = unlocked
	remaining, err := t.stillCandidates(ctx, viewerID, picks)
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
	profiles, err := t.d.Profiles.PublicProfiles(ctx, viewerID, open)
	if err != nil {
		return page, err
	}
	for _, id := range open {
		if p, ok := profiles[id]; ok {
			page.Cards = append(page.Cards, DeckCard{Profile: p.Card})
		}
	}
	urls, err := t.d.Previews.BlurredPreviews(ctx, hidden)
	if err != nil {
		return page, err
	}
	for _, id := range hidden {
		tile := LockedPick{}
		if u, ok := urls[id]; ok {
			tile.ImageURL = &u
		}
		page.Locked = append(page.Locked, tile)
	}
	page.Total = len(page.Cards) + len(page.Locked)
	return page, nil
}

// Purge is ACC-61: the member's picks and every pick of them.
func (t *TopPicks) Purge(ctx context.Context, userID string) error {
	return t.store.PurgeTopPicks(ctx, userID)
}

// stillCandidates is DIS-123: active with enough approved photos, and not swiped, blocked or
// matched (the deck's exclusions). Filters and distance wait for the next set.
func (t *TopPicks) stillCandidates(ctx context.Context, viewerID string, picks []model.TopPick) (map[string]bool, error) {
	if len(picks) == 0 {
		return map[string]bool{}, nil
	}
	ids := make([]string, len(picks))
	for i, p := range picks {
		ids[i] = p.CandidateID
	}
	excluded, err := t.exclusions.ExcludedUserIDs(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	listed, err := t.store.StillListed(ctx, ids, minApprovedPhotos)
	if err != nil {
		return nil, err
	}
	for _, id := range excluded {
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
