package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// ResolveFlagStore is what resolving a flag needs from storage.
type ResolveFlagStore interface {
	ResolveFlag(ctx context.Context, userID string, typ enum.UserFlagType, resolution string, at time.Time) (bool, error)
}

// ResolveFlag closes the open flag of a type (SAF-22, SAF-28).
type ResolveFlag struct {
	store ResolveFlagStore
	d     Deps
}

// NewResolveFlag returns the use case.
func NewResolveFlag(store ResolveFlagStore, d Deps) *ResolveFlag {
	return &ResolveFlag{store: store, d: d}
}

// Run reports false when none was open.
func (u *ResolveFlag) Run(ctx context.Context, userID string, typ enum.UserFlagType, resolution string) (bool, error) {
	return u.store.ResolveFlag(ctx, userID, typ, resolution, u.d.Clock.Now())
}
