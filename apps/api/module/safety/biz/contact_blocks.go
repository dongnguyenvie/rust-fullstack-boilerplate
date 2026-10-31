package biz

import (
	"context"
	"time"

	"api/module/safety/model"
)

// ContactBlockSummary is SAF-55.
type ContactBlockSummary struct {
	Count         int
	SyncedAt      *time.Time
	PepperVersion *string
}

// ContactBlocksStore is what the summary needs from storage.
type ContactBlocksStore interface {
	ContactSummary(ctx context.Context, ownerID string) (count int, syncedAt *time.Time, err error)
}

// ContactBlocks is the member's summary of blocked contact hashes.
type ContactBlocks struct{ store ContactBlocksStore }

// NewContactBlocks returns the use case.
func NewContactBlocks(store ContactBlocksStore) *ContactBlocks { return &ContactBlocks{store: store} }

// Run is the count and last sync of the owner's hashes.
func (u *ContactBlocks) Run(ctx context.Context, ownerID string) (ContactBlockSummary, error) {
	n, at, err := u.store.ContactSummary(ctx, ownerID)
	out := ContactBlockSummary{Count: n}
	if n > 0 {
		v := model.PepperVersion
		out.SyncedAt, out.PepperVersion = at, &v
	}
	return out, err
}
