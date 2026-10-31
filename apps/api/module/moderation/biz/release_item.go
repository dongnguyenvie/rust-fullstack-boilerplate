package biz

import (
	"context"

	"api/internal/enum"
)

// ReleaseItemStore is what releasing a claim needs from storage.
type ReleaseItemStore interface {
	ReleaseClaim(ctx context.Context, itemType enum.QueueItemType, itemID, moderatorID string) error
}

// ReleaseItem lets go of the caller's own claim (MOD-12).
type ReleaseItem struct{ store ReleaseItemStore }

// NewReleaseItem returns the use case.
func NewReleaseItem(store ReleaseItemStore, _ Deps) *ReleaseItem { return &ReleaseItem{store: store} }

// Run drops the claim; someone else's claim is left alone.
func (u *ReleaseItem) Run(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemID string) error {
	return u.store.ReleaseClaim(ctx, typ, itemID, moderatorID)
}
