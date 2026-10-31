package biz

import (
	"cmp"
	"context"
	"slices"
	"time"

	"api/module/discovery/model"
	usersport "api/module/users/port"
)

// TopPicksMakerStore is what computing a daily set needs from storage.
type TopPicksMakerStore interface {
	ReplaceTopPicks(ctx context.Context, viewerID string, picks []model.TopPick) error
}

// topPicksMaker is DIS-121, DIS-122: the viewer's candidates at rung 0, best score first, shared by
// the daily batches and the on-demand set of TopPicks.
type topPicksMaker struct {
	store      TopPicksMakerStore
	d          Deps
	viewers    viewerReader
	candidates candidateReader
	exclusions exclusionReader
}

func newTopPicksMaker(store TopPicksMakerStore, d Deps) topPicksMaker {
	return topPicksMaker{store: store, d: d, viewers: viewerReader{d: d}, candidates: candidateReader{d: d}, exclusions: exclusionReader{d: d}}
}

type scoredPick struct {
	id     string
	score  float64
	jitter float64
}

// compute replaces the viewer's set; it returns how many picks were stored.
func (t topPicksMaker) compute(ctx context.Context, viewerID string) (int, error) {
	return t.computeCapped(ctx, viewerID, 0)
}

// computeCapped is compute reading at most maxPages scan pages (nearest first); 0 reads them all.
func (t topPicksMaker) computeCapped(ctx context.Context, viewerID string, maxPages int) (int, error) {
	now := t.d.Clock.Now()
	vc, err := t.viewers.context(ctx, viewerID)
	if err != nil {
		return 0, err
	}
	if vc == nil {
		return 0, t.store.ReplaceTopPicks(ctx, viewerID, nil)
	}
	l, err := t.exclusions.likers(ctx, viewerID)
	if err != nil {
		return 0, err
	}
	q := CandidateQuery{Viewer: vc, Filters: vc.Filters, Exclude: l.liked, LikedYou: l.isLiked}
	best, err := t.best(ctx, q, Day(now, Zone(model.TopPicksTimeZone)), now, maxPages)
	if err != nil {
		return 0, err
	}
	expires := now.Add(model.TopPicksTTL)
	picks := make([]model.TopPick, len(best))
	for i, p := range best {
		picks[i] = model.TopPick{ViewerID: viewerID, CandidateID: p.id, Rank: i + 1, Score: p.score, CreatedAt: now, ExpiresAt: expires}
	}
	if err := t.store.ReplaceTopPicks(ctx, viewerID, picks); err != nil {
		return 0, err
	}
	if len(best) == 0 {
		if err := t.d.Cache.Set(ctx, model.TopPicksEmptyKey(viewerID), []byte("1"), model.TopPicksEmptyTTL); err != nil {
			t.d.Log.WarnContext(ctx, "top picks empty marker not saved", "err", err)
		}
	}
	return len(best), nil
}

// best scores every candidate of the rung, page by page, keeping the TopPicksDailySize best (score,
// then the day's jitter, then id).
func (t topPicksMaker) best(ctx context.Context, q CandidateQuery, day string, now time.Time, maxPages int) ([]scoredPick, error) {
	var best []scoredPick
	pages := 0
	var after *usersport.DiscoveryCursor
	for {
		page, err := t.candidates.scan(ctx, q, t.candidates.window(), nil, after, model.TopPicksScanPage)
		if err != nil {
			return nil, err
		}
		for _, c := range page.candidates {
			if c.Profile == nil {
				continue // DIS-122 scores the profile: no profiles row, no pick
			}
			best = append(best, scoredPick{id: c.ID, score: score(c, q.Viewer, now), jitter: dayJitter(q.Viewer.Viewer.ID, day, "picks", c.ID)})
		}
		slices.SortFunc(best, func(a, b scoredPick) int {
			return cmp.Or(cmp.Compare(b.score, a.score), cmp.Compare(a.jitter, b.jitter), cmp.Compare(a.id, b.id))
		})
		best = best[:min(len(best), model.TopPicksDailySize)]
		pages++
		if page.next == nil || (maxPages > 0 && pages >= maxPages) {
			return best, nil
		}
		after = page.next
	}
}

// score is DIS-122: completeness, the verified badge, activity, shared interests and the same
// looking-for, weighted.
func score(c Candidate, vc *ViewerContext, now time.Time) float64 {
	p := c.Profile
	complete := 0
	for _, ok := range []bool{
		p.HasBio, p.HasJobTitle, p.HasSchool, p.HasHeight, p.LookingFor != nil, len(p.Interests) >= 3,
		p.LifestyleAnswers >= 3, c.Photos >= model.TopPickCompletePhotos,
	} {
		if ok {
			complete++
		}
	}
	verified := 0.0
	if verifiedBadge(p, c.MainPhotoID) {
		verified = 1
	}
	activity := 0.2
	switch {
	case !c.ActiveAt.Before(now.Add(-24 * time.Hour)):
		activity = 1
	case !c.ActiveAt.Before(now.AddDate(0, 0, -7)):
		activity = 0.6
	}
	shared := 0
	for _, i := range unique(p.Interests) {
		if slices.Contains(vc.Interests, i) {
			shared++
		}
	}
	sharedBase := max(1, min(3, len(vc.Interests)))
	same := 0.0
	if vc.LookingFor != nil && p.LookingFor != nil && *vc.LookingFor == *p.LookingFor {
		same = 1
	}
	return model.WeightCompleteness*float64(complete)/8 + model.WeightVerified*verified + model.WeightActivity*activity +
		model.WeightSharedInterests*min(1, float64(shared)/float64(sharedBase)) + model.WeightLookingFor*same
}
