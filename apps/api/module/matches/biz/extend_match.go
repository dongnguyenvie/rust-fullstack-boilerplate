package biz

import (
	"context"
	"time"

	"api/module/matches/model"
)

// ExtendMatchStore is what extend needs from storage.
type ExtendMatchStore interface {
	ReaderStore
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// Extend applies MAT-64 if still allowed; false when not.
	Extend(ctx context.Context, id, by string, expiresAt, now time.Time) (bool, error)
}

// ExtendMatch is MAT-64: +24 h, once per match, either member, before it is due.
type ExtendMatch struct {
	store  ExtendMatchStore
	reader reader
	d      Deps
}

// NewExtendMatch returns the use case.
func NewExtendMatch(store ExtendMatchStore, d Deps) *ExtendMatch {
	return &ExtendMatch{store: store, reader: newReader(store, d), d: d}
}

// Run extends the viewer's match and returns it as they now see it.
func (u *ExtendMatch) Run(ctx context.Context, viewerID, matchID string) (MatchView, error) {
	match, err := u.reader.active(ctx, viewerID, matchID)
	if err != nil {
		return MatchView{}, err
	}
	now := u.d.Clock.Now()
	if !match.CanExtend(now) {
		return MatchView{}, model.ErrExtendNotAllowed
	}
	expires := match.ExpiresAt.Add(model.ExtendBy)
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		ok, err := u.store.Extend(ctx, match.ID, viewerID, expires, now)
		if err != nil {
			return err
		}
		if !ok {
			return model.ErrExtendNotAllowed
		}
		return u.d.Events.Publish(ctx, model.TopicExtended, model.ExtendedEvent{
			MatchID: match.ID, UserLowID: match.UserLowID, UserHighID: match.UserHighID, ExtendedBy: viewerID, ExpiresAt: expires,
		})
	})
	if err != nil {
		return MatchView{}, err
	}
	scheduleExpiry(ctx, u.d, match.ID, expires)
	return u.reader.view(ctx, viewerID, match.ID)
}
