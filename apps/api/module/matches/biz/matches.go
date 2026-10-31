package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/common/dbtx"
	"api/component/queue"
	"api/internal/enum"
	"api/module/matches/model"
	swipesport "api/module/swipes/port"
)

// MatchCreatedRealtime is the data of the match.created realtime event: the member who liked
// first sees "It's a match" in an open app.
type MatchCreatedRealtime struct {
	Match MatchModel `json:"match"`
}

// MatchRemovedRealtime is the data of match.removed: a match ended; no reason and no actor (MAT-31).
type MatchRemovedRealtime struct {
	MatchID string `json:"matchId"`
}

// Matches are creation (MAT-1..5), unmatch (MAT-30..32), the ending block, report, deletion, ban
// and expiry share (MAT-33, SAF-4, MAT-62), and expiring matches (MAT-60..65).
type Matches struct {
	store  Store
	reader *Reader
	d      Deps
}

// NewMatches returns the match use cases.
func NewMatches(store Store, reader *Reader, d Deps) *Matches {
	return &Matches{store: store, reader: reader, d: d}
}

var _ swipesport.Matcher = (*Matches)(nil)

// OnPositiveSwipe implements swipes port.Matcher, inside the swipe transaction. It returns nil
// when there is no reverse like, the pair is blocked, or the pair's match already ended (MAT-6).
// The pair advisory lock serialises two simultaneous mutual likes and the insert is ON CONFLICT
// DO NOTHING followed by a select, so exactly one row exists and both swipers get the same id
// (MAT-3, P5.3).
func (m *Matches) OnPositiveSwipe(ctx context.Context, s swipesport.Swipe) (*swipesport.MatchRef, error) {
	low, high := model.OrderedPair(s.SwiperID, s.TargetID)
	if err := m.store.LockPair(ctx, low, high); err != nil {
		return nil, err
	}
	found, reverseSuper, err := m.store.ReverseLike(ctx, s.TargetID, s.SwiperID)
	if err != nil || !found {
		return nil, err
	}
	blocked, err := m.d.Blocks.BlockedAmong(ctx, s.SwiperID, []string{s.TargetID})
	if err != nil || blocked[s.TargetID] {
		return nil, err
	}
	now := m.d.Clock.Now()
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
	match, err := m.store.InsertMatch(ctx, row)
	if err != nil {
		return nil, err
	}
	created := match != nil
	if !created {
		if match, err = m.store.FindPair(ctx, low, high); err != nil {
			return nil, err
		}
	}
	if match == nil || match.UnmatchedAt != nil {
		return nil, nil
	}
	if created {
		// MAT-5: matches.created commits with the swipe that created the match (ENG-91).
		err := m.d.Events.Publish(ctx, model.TopicCreated, model.CreatedEvent{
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
func (m *Matches) MatchBetween(ctx context.Context, viewerID, otherID string) (*swipesport.MatchRef, error) {
	low, high := model.OrderedPair(viewerID, otherID)
	match, err := m.store.FindPair(ctx, low, high)
	if err != nil || match == nil {
		return nil, err
	}
	ref := refOf(*match, viewerID, m.d.Clock.Now())
	return &ref, nil
}

// AfterCommit implements swipes port.Matcher (MAT-5): the analytics event, the realtime event to
// the member who liked first, and the expiry job (matches.created committed with the swipe).
func (m *Matches) AfterCommit(ctx context.Context, swiperID string, ref swipesport.MatchRef) error {
	match, err := m.store.Find(ctx, ref.MatchID)
	if err != nil || match == nil {
		return err
	}
	first := match.Other(swiperID)
	// ENG-15: once per match, for both members.
	for _, id := range []string{match.UserLowID, match.UserHighID} {
		m.d.Analytics.Capture(id, "match_created", map[string]any{"is_super_like": match.IsSuperLike})
	}
	if match.ExpiresAt != nil {
		m.schedule(ctx, match.ID, *match.ExpiresAt)
	}
	out, err := m.reader.Outputs(ctx, first, []model.Match{*match})
	if err != nil {
		return err
	}
	if len(out) > 0 {
		send(ctx, m.d, first, model.RealtimeCreated, MatchCreatedRealtime{Match: out[0]})
	}
	return nil
}

// Unmatch is MAT-30..32: silent; either member; the match disappears for both, for good.
func (m *Matches) Unmatch(ctx context.Context, viewerID, matchID string) error {
	match, err := m.reader.Active(ctx, viewerID, matchID)
	if err != nil {
		return err
	}
	_, err = m.End(ctx, *match, model.EndedUnmatch, &viewerID, nil)
	return err
}

// EndAllFor is MAT-33: block, deletion and ban end every active match of the member.
func (m *Matches) EndAllFor(ctx context.Context, userID string, reason model.EndedReason, endedBy *string) (int, error) {
	rows, err := m.store.ActiveOf(ctx, userID)
	if err != nil {
		return 0, err
	}
	ended := 0
	for _, row := range rows {
		ok, err := m.End(ctx, row, reason, endedBy, nil)
		if err != nil {
			return ended, err
		}
		if ok {
			ended++
		}
	}
	return ended, nil
}

// EndBetween is SAF-4: ends the pair's active match, if any (block, report).
func (m *Matches) EndBetween(ctx context.Context, a, b string, reason model.EndedReason, endedBy *string) (bool, error) {
	low, high := model.OrderedPair(a, b)
	match, err := m.store.ActiveBetween(ctx, low, high)
	if err != nil || match == nil {
		return false, err
	}
	return m.End(ctx, *match, reason, endedBy, nil)
}

// End is conditional on the match still being active (and due when dueBy is set, MAT-62), so two
// racing ends publish one event; the end and matches.unmatched commit together.
func (m *Matches) End(ctx context.Context, match model.Match, reason model.EndedReason, endedBy *string, dueBy *time.Time) (bool, error) {
	var ended bool
	err := m.store.InTx(ctx, func(ctx context.Context) error {
		ok, err := m.store.End(ctx, match.ID, reason, endedBy, m.d.Clock.Now(), dueBy)
		if err != nil || !ok {
			return err
		}
		ended = true
		// Both members' open apps drop it; the event names neither reason nor actor (MAT-31).
		dbtx.AfterCommit(ctx, func(ctx context.Context) {
			for _, id := range []string{match.UserLowID, match.UserHighID} {
				send(ctx, m.d, id, model.RealtimeRemoved, MatchRemovedRealtime{MatchID: match.ID})
			}
		})
		return m.d.Events.Publish(ctx, model.TopicUnmatched, model.UnmatchedEvent{
			MatchID: match.ID, UserLowID: match.UserLowID, UserHighID: match.UserHighID, EndedBy: endedBy, Reason: reason,
		})
	})
	return ended && err == nil, err
}

// Extend is MAT-64: +24 h, once per match, either member, before it is due.
func (m *Matches) Extend(ctx context.Context, viewerID, matchID string) (MatchModel, error) {
	match, err := m.reader.Active(ctx, viewerID, matchID)
	if err != nil {
		return MatchModel{}, err
	}
	now := m.d.Clock.Now()
	if !match.CanExtend(now) {
		return MatchModel{}, model.ErrExtendNotAllowed
	}
	expires := match.ExpiresAt.Add(model.ExtendBy)
	err = m.store.InTx(ctx, func(ctx context.Context) error {
		ok, err := m.store.Extend(ctx, match.ID, viewerID, expires, now)
		if err != nil {
			return err
		}
		if !ok {
			return model.ErrExtendNotAllowed
		}
		return m.d.Events.Publish(ctx, model.TopicExtended, model.ExtendedEvent{
			MatchID: match.ID, UserLowID: match.UserLowID, UserHighID: match.UserHighID, ExtendedBy: viewerID, ExpiresAt: expires,
		})
	})
	if err != nil {
		return MatchModel{}, err
	}
	m.schedule(ctx, match.ID, expires)
	return m.reader.Match(ctx, viewerID, match.ID)
}

// MessageSent is MAT-61: the first visible message keeps the match for good.
func (m *Matches) MessageSent(ctx context.Context, matchID string) error {
	return m.store.ClearExpiry(ctx, matchID)
}

// Expire is MAT-62, run by the job and the sweep. It re-reads the row: an ended match, a moved or
// cleared expires_at, or a conversation with a message is left alone.
func (m *Matches) Expire(ctx context.Context, j model.ExpireJob) (bool, error) {
	match, err := m.store.Find(ctx, j.MatchID)
	if err != nil || match == nil || match.UnmatchedAt != nil || match.ExpiresAt == nil {
		return false, err
	}
	now := m.d.Clock.Now()
	if match.ExpiresAt.UnixMilli() != j.ExpiresAt || match.ExpiresAt.After(now) {
		return false, nil
	}
	written, err := m.store.HasMessage(ctx, match.ID)
	if err != nil {
		return false, err
	}
	if written {
		return false, m.store.ClearExpiry(ctx, match.ID)
	}
	return m.End(ctx, *match, model.EndedExpired, nil, &now)
}

// Sweep is the MAT-62 backstop: due matches a lost job missed. Returns how many ended.
func (m *Matches) Sweep(ctx context.Context) (int, error) {
	due, err := m.store.Due(ctx, m.d.Clock.Now(), model.SweepBatch)
	if err != nil {
		return 0, err
	}
	ended := 0
	for _, row := range due {
		ok, err := m.Expire(ctx, model.ExpireJob{MatchID: row.ID, ExpiresAt: row.ExpiresAt.UnixMilli()})
		if err != nil {
			return ended, err
		}
		if ok {
			ended++
		}
	}
	return ended, nil
}

// schedule enqueues the delayed matches.expire; on failure the hourly sweep ends it instead.
func (m *Matches) schedule(ctx context.Context, matchID string, expiresAt time.Time) {
	payload, err := json.Marshal(model.ExpireJob{MatchID: matchID, ExpiresAt: expiresAt.UnixMilli()})
	if err == nil {
		id := fmt.Sprintf("%s:%s:%d", model.JobExpire, matchID, expiresAt.UnixMilli())
		_, err = m.d.Jobs.EnqueueIn(ctx, max(0, expiresAt.Sub(m.d.Clock.Now())), model.JobExpire, payload, queue.WithID(id))
	}
	if err != nil {
		m.d.Log.ErrorContext(ctx, "scheduling the match expiry failed", "match", matchID, "err", err)
	}
}

func refOf(match model.Match, viewerID string, now time.Time) swipesport.MatchRef {
	return swipesport.MatchRef{
		MatchID: match.ID, CreatedAt: match.CreatedAt, IsSuperLike: match.IsSuperLike,
		OtherUserID: match.Other(viewerID), ExpiresAt: match.ExpiresAt, CanExtend: match.CanExtend(now),
	}
}
