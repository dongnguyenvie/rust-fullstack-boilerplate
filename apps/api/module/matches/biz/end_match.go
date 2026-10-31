package biz

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/matches/model"
)

// EndMatchStore is what ending a match needs from storage.
type EndMatchStore interface {
	// InTx runs fn in a transaction (a savepoint inside one), so a change and its event commit
	// together (ENG-489).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// End ends the match if still active (and still due when dueBy is set); false when not.
	End(ctx context.Context, id string, reason model.EndedReason, endedBy *string, now time.Time, dueBy *time.Time) (bool, error)
	ActiveOf(ctx context.Context, userID string) ([]model.Match, error)
	ActiveBetween(ctx context.Context, low, high string) (*model.Match, error)
}

// EndMatch is the ending unmatch, block, report, deletion, ban and expiry share (MAT-30..34,
// SAF-4, MAT-62); the other use cases and the port call it.
type EndMatch struct {
	store EndMatchStore
	d     Deps
}

// NewEndMatch returns the shared ending.
func NewEndMatch(store EndMatchStore, d Deps) *EndMatch { return &EndMatch{store: store, d: d} }

// End is conditional on the match still being active (and due when dueBy is set, MAT-62), so two
// racing ends publish one event; the end and matches.unmatched commit together.
func (e *EndMatch) End(ctx context.Context, match model.Match, reason model.EndedReason, endedBy *string, dueBy *time.Time) (bool, error) {
	var ended bool
	err := e.store.InTx(ctx, func(ctx context.Context) error {
		ok, err := e.store.End(ctx, match.ID, reason, endedBy, e.d.Clock.Now(), dueBy)
		if err != nil || !ok {
			return err
		}
		ended = true
		// Both members' open apps drop it; the event names neither reason nor actor (MAT-31).
		dbtx.AfterCommit(ctx, func(ctx context.Context) {
			for _, id := range []string{match.UserLowID, match.UserHighID} {
				e.d.Announce.MatchRemoved(ctx, id, match.ID)
			}
		})
		return e.d.Events.Publish(ctx, model.TopicUnmatched, model.UnmatchedEvent{
			MatchID: match.ID, UserLowID: match.UserLowID, UserHighID: match.UserHighID, EndedBy: endedBy, Reason: reason,
		})
	})
	return ended && err == nil, err
}

// EndAllFor is MAT-33: block, deletion and ban end every active match of the member.
func (e *EndMatch) EndAllFor(ctx context.Context, userID string, reason model.EndedReason, endedBy *string) (int, error) {
	rows, err := e.store.ActiveOf(ctx, userID)
	if err != nil {
		return 0, err
	}
	ended := 0
	for _, row := range rows {
		ok, err := e.End(ctx, row, reason, endedBy, nil)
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
func (e *EndMatch) EndBetween(ctx context.Context, a, b string, reason model.EndedReason, endedBy *string) (bool, error) {
	low, high := model.OrderedPair(a, b)
	match, err := e.store.ActiveBetween(ctx, low, high)
	if err != nil || match == nil {
		return false, err
	}
	return e.End(ctx, *match, reason, endedBy, nil)
}
