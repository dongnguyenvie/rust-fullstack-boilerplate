package port

import (
	"context"

	"api/module/matches/biz"
)

// ChatsMatch is what the chats module reads of a match.
type ChatsMatch = biz.ChatsMatch

// ChatsReads answers the chats module's match reads, one query per call: whether a
// conversation's match is still active (CHA-24..29) and the match of a reported pair (SAF-34).
type ChatsReads interface {
	// MatchesByID are the matches among ids, active or ended; an unknown id is missing.
	MatchesByID(ctx context.Context, ids []string) (map[string]ChatsMatch, error)
	// PairMatch is the id of the pair's match, active or ended, "" when there is none.
	PairMatch(ctx context.Context, a, b string) (string, error)
}

var _ ChatsReads = (*biz.ChatsReads)(nil)
