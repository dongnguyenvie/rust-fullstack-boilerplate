package port

import (
	"context"

	"api/module/matches/biz"
)

// SwipesReads answers the swipes module's match reads, one query per call: which of a member's
// sent likes already became a match (SUB-40).
type SwipesReads interface {
	// MatchedAmong is the set of otherIDs viewerID has a match with, active or ended.
	MatchedAmong(ctx context.Context, viewerID string, otherIDs []string) (map[string]bool, error)
}

var _ SwipesReads = (*biz.SwipesReads)(nil)
