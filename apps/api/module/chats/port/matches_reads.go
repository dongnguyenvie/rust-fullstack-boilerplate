package port

import "context"

// MatchesReadStore is the conversation reads behind MatchesReads (implemented by the chats storage).
type MatchesReadStore interface {
	// MatchesWithMessage are the ids among matchIDs whose conversation has a message.
	MatchesWithMessage(ctx context.Context, matchIDs []string) ([]string, error)
}

// MatchesReads answers the matches module's conversation reads: whether a match's conversation has
// a message, which keeps it from expiring (MAT-61, MAT-62).
type MatchesReads struct{ store MatchesReadStore }

// NewMatchesReads wraps the store.
func NewMatchesReads(s MatchesReadStore) *MatchesReads { return &MatchesReads{store: s} }

// WithMessage is the set of matchIDs whose conversation has a message (one query).
func (r *MatchesReads) WithMessage(ctx context.Context, matchIDs []string) (map[string]bool, error) {
	if len(matchIDs) == 0 {
		return map[string]bool{}, nil
	}
	ids, err := r.store.MatchesWithMessage(ctx, matchIDs)
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}
