package biz

import (
	"context"
	"time"
)

// SweepClaimsStore is what the claims sweep needs from storage.
type SweepClaimsStore interface {
	SweepClaims(ctx context.Context, now time.Time) error
}

// SweepClaims deletes expired claims (they are already free; this keeps the table small).
type SweepClaims struct {
	store SweepClaimsStore
	d     Deps
}

// NewSweepClaims returns the use case.
func NewSweepClaims(store SweepClaimsStore, d Deps) *SweepClaims {
	return &SweepClaims{store: store, d: d}
}

// Run is the job of model.JobSweepClaims.
func (u *SweepClaims) Run(ctx context.Context) error {
	return u.store.SweepClaims(ctx, u.d.Clock.Now())
}
