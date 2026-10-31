package biz

import (
	"context"

	"api/module/matches/model"
)

// ChatsReadsStore is what the chats reads need from storage.
type ChatsReadsStore interface {
	// ByIDs are the matches among ids, active or ended (one query).
	ByIDs(ctx context.Context, ids []string) ([]model.Match, error)
	FindPair(ctx context.Context, low, high string) (*model.Match, error)
}

// ChatsMatch is what the chats module reads of a match: its pair and whether it is still active
// (a conversation stays reachable only while its match is, CHA-24..29).
type ChatsMatch struct {
	ID         string
	UserLowID  string
	UserHighID string
	Active     bool
}

// ChatsReads answers the chats module's match reads (the chats port of matches).
type ChatsReads struct{ store ChatsReadsStore }

// NewChatsReads returns the reads.
func NewChatsReads(store ChatsReadsStore, _ Deps) *ChatsReads { return &ChatsReads{store: store} }

// MatchesByID are the matches among ids, active or ended; an unknown id is missing.
func (u *ChatsReads) MatchesByID(ctx context.Context, ids []string) (map[string]ChatsMatch, error) {
	out := map[string]ChatsMatch{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := u.store.ByIDs(ctx, ids)
	for _, m := range rows {
		out[m.ID] = ChatsMatch{ID: m.ID, UserLowID: m.UserLowID, UserHighID: m.UserHighID, Active: m.UnmatchedAt == nil}
	}
	return out, err
}

// PairMatch is the id of the pair's match, active or ended, "" when they never matched (SAF-34).
func (u *ChatsReads) PairMatch(ctx context.Context, a, b string) (string, error) {
	low, high := model.OrderedPair(a, b)
	m, err := u.store.FindPair(ctx, low, high)
	if err != nil || m == nil {
		return "", err
	}
	return m.ID, nil
}
