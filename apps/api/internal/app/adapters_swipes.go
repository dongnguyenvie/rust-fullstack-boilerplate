package app

import (
	"context"
	"time"
)

// swipesGuard gives swipes the hard swipe rate limits of safety (SAF-24, SAF-27): safety's
// (ok, resetsAt) as swipes' "when the member may swipe again", nil while under the limits.
type swipesGuard struct {
	check func(ctx context.Context, userID string) (bool, time.Time, error)
}

func (g swipesGuard) Consume(ctx context.Context, userID string, _ time.Time) (*time.Time, error) {
	ok, resetsAt, err := g.check(ctx, userID)
	if err != nil || ok {
		return nil, err
	}
	return &resetsAt, nil
}
