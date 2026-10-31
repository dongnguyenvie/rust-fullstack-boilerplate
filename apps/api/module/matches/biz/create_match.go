package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/matches/model"
	swipesport "api/module/swipes/port"
)

// Likes reads a swipe (swipes module), joining the transaction ctx carries.
type Likes interface {
	// Liked reports a like or super like of swiperID on targetID, and whether it was a super like.
	Liked(ctx context.Context, swiperID, targetID string) (found, isSuper bool, err error)
}

// Blocks reports blocked pairs (safety module).
type Blocks interface {
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// CreateMatchStore is what match creation needs from storage.
type CreateMatchStore interface {
	ReaderStore
	// LockPair takes the pair advisory lock until the transaction ends (MAT-3).
	LockPair(ctx context.Context, low, high string) error
	// InsertMatch inserts unless the pair exists (ON CONFLICT DO NOTHING); nil when it existed.
	InsertMatch(ctx context.Context, m model.Match) (*model.Match, error)
	FindPair(ctx context.Context, low, high string) (*model.Match, error)
	Find(ctx context.Context, id string) (*model.Match, error)
}

// CreateMatch is MAT-1..5, the swipes port.Matcher: a match on a mutual like, inside the swipe
// transaction, then its announcements after the commit.
type CreateMatch struct {
	store  CreateMatchStore
	reader reader
	d      Deps
}

// NewCreateMatch returns the matcher.
func NewCreateMatch(store CreateMatchStore, d Deps) *CreateMatch {
	return &CreateMatch{store: store, reader: newReader(store, d), d: d}
}

var _ swipesport.Matcher = (*CreateMatch)(nil)

// OnPositiveSwipe implements swipes port.Matcher, inside the swipe transaction. It returns nil
// when there is no reverse like, the pair is blocked, or the pair's match already ended (MAT-6).
// The pair advisory lock serialises two simultaneous mutual likes and the insert is ON CONFLICT
// DO NOTHING followed by a select, so exactly one row exists and both swipers get the same id
// (MAT-3, P5.3).
func (c *CreateMatch) OnPositiveSwipe(ctx context.Context, s swipesport.Swipe) (*swipesport.MatchRef, error) {
	low, high := model.OrderedPair(s.SwiperID, s.TargetID)
	if err := c.store.LockPair(ctx, low, high); err != nil {
		return nil, err
	}
	found, reverseSuper, err := c.d.Likes.Liked(ctx, s.TargetID, s.SwiperID)
	if err != nil || !found {
		return nil, err
	}
	blocked, err := c.d.Blocks.BlockedAmong(ctx, s.SwiperID, []string{s.TargetID})
	if err != nil || blocked[s.TargetID] {
		return nil, err
	}
	now := c.d.Clock.Now()
	expires := now.Add(model.MatchWindow)
	row := model.Match{
		UserLowID: low, UserHighID: high, CreatedAt: now, UpdatedAt: now, ExpiresAt: &expires,
		IsSuperLike: s.Action == enum.SwipeActionSuperLike || reverseSuper,
	}
	// The second swiper has seen it: they get it in the swipe response.
	if low == s.SwiperID {
		row.SeenByLowAt = &now
	} else {
		row.SeenByHighAt = &now
	}
	match, err := c.store.InsertMatch(ctx, row)
	if err != nil {
		return nil, err
	}
	created := match != nil
	if !created {
		if match, err = c.store.FindPair(ctx, low, high); err != nil {
			return nil, err
		}
	}
	if match == nil || match.UnmatchedAt != nil {
		return nil, nil
	}
	if created {
		// MAT-5: matches.created commits with the swipe that created the match (ENG-91).
		err := c.d.Events.Publish(ctx, model.TopicCreated, model.CreatedEvent{
			MatchID: match.ID, UserLowID: match.UserLowID, UserHighID: match.UserHighID,
			FirstSwiperID: s.TargetID, SecondSwiperID: s.SwiperID, IsSuperLike: match.IsSuperLike,
			CreatedAt: match.CreatedAt, ExpiresAt: match.ExpiresAt,
		})
		if err != nil {
			return nil, err
		}
	}
	ref := refOf(*match, s.SwiperID, now)
	ref.Created = created
	return &ref, nil
}

// MatchBetween implements swipes port.Matcher: any match of the pair, active or ended.
func (c *CreateMatch) MatchBetween(ctx context.Context, viewerID, otherID string) (*swipesport.MatchRef, error) {
	low, high := model.OrderedPair(viewerID, otherID)
	match, err := c.store.FindPair(ctx, low, high)
	if err != nil || match == nil {
		return nil, err
	}
	ref := refOf(*match, viewerID, c.d.Clock.Now())
	return &ref, nil
}

// AfterCommit implements swipes port.Matcher (MAT-5): the analytics event, the realtime event to
// the member who liked first, and the expiry job (matches.created committed with the swipe).
func (c *CreateMatch) AfterCommit(ctx context.Context, swiperID string, ref swipesport.MatchRef) error {
	match, err := c.store.Find(ctx, ref.MatchID)
	if err != nil || match == nil {
		return err
	}
	first := match.Other(swiperID)
	// ENG-15: once per match, for both members.
	for _, id := range []string{match.UserLowID, match.UserHighID} {
		c.d.Analytics.Capture(id, "match_created", map[string]any{"is_super_like": match.IsSuperLike})
	}
	if match.ExpiresAt != nil {
		scheduleExpiry(ctx, c.d, match.ID, *match.ExpiresAt)
	}
	out, err := c.reader.views(ctx, first, []model.Match{*match})
	if err != nil {
		return err
	}
	if len(out) > 0 {
		c.d.Announce.MatchCreated(ctx, first, out[0])
	}
	return nil
}

func refOf(match model.Match, viewerID string, now time.Time) swipesport.MatchRef {
	return swipesport.MatchRef{
		MatchID: match.ID, CreatedAt: match.CreatedAt, IsSuperLike: match.IsSuperLike,
		OtherUserID: match.Other(viewerID), ExpiresAt: match.ExpiresAt, CanExtend: match.CanExtend(now),
	}
}
