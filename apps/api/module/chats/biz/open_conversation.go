package biz

import (
	"context"
	"time"

	"api/common/ids"
)

// OpenConversationStore is what opening a match's conversation needs from storage.
type OpenConversationStore interface {
	// OpenForMatch creates the match's conversation with its two members and returns its id;
	// idempotent: an existing conversation of the match is kept and its id returned.
	OpenForMatch(ctx context.Context, conversationID, matchID string, userIDs [2]string, now time.Time) (string, error)
	// CloseForMatch closes the open conversation of a match.
	CloseForMatch(ctx context.Context, matchID string, now time.Time) error
}

// openForMatch is CHA-1: the match's conversation with exactly its two members, only while the
// match is active. Listeners run in no order (ENG-474), so a match that ended before or while the
// conversation opened gets it closed again; ok is false then.
func openForMatch(ctx context.Context, store OpenConversationStore, d Deps, matchID string) (id string, ok bool, err error) {
	match, active, err := activeMatch(ctx, d, matchID)
	if err != nil || !active {
		return "", false, err
	}
	id, err = store.OpenForMatch(ctx, ids.New(), matchID, [2]string{match.UserLowID, match.UserHighID}, d.Clock.Now())
	if err != nil {
		return "", false, err
	}
	if _, active, err = activeMatch(ctx, d, matchID); err != nil || active {
		return id, active, err
	}
	return "", false, store.CloseForMatch(ctx, matchID, d.Clock.Now())
}

// activeMatch is the match and whether it exists and is active.
func activeMatch(ctx context.Context, d Deps, matchID string) (matchRef, bool, error) {
	ms, err := d.Matches.MatchesByID(ctx, []string{matchID})
	if err != nil {
		return matchRef{}, false, err
	}
	m, ok := ms[matchID]
	return matchRef{UserLowID: m.UserLowID, UserHighID: m.UserHighID}, ok && m.Active, nil
}

// matchRef is the pair of a match.
type matchRef struct{ UserLowID, UserHighID string }

func (m matchRef) has(userID string) bool { return m.UserLowID == userID || m.UserHighID == userID }
