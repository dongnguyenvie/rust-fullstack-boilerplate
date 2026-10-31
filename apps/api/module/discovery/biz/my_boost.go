package biz

import "context"

// MyBoost is DIS-105: Boosts left this month, the running Boost and the summary still to show.
type MyBoost struct{ r boostReader }

// NewMyBoost returns the use case.
func NewMyBoost(store BoostStatusStore, d Deps) *MyBoost {
	return &MyBoost{r: boostReader{store: store, d: d}}
}

// Run is the member's Boost status.
func (u *MyBoost) Run(ctx context.Context, userID string) (BoostStatus, error) {
	return u.r.status(ctx, userID)
}
