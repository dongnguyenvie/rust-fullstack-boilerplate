package biz

import (
	"context"
	"time"

	"api/module/files/model"
)

const cleanupBatch = 100

// CleanupOrphansStore is what CleanupOrphans needs from storage.
type CleanupOrphansStore interface {
	// ListOrphans returns up to limit files in a deletable status created before cutoff, oldest first.
	ListOrphans(ctx context.Context, cutoff time.Time, limit int) ([]model.File, error)
	// RetireDeletable moves a deletable file to DELETED and reports whether this call did it.
	RetireDeletable(ctx context.Context, id string) (bool, error)
	// DeleteRetired removes a DELETED row.
	DeleteRetired(ctx context.Context, id string) error
}

// CleanupOrphans deletes the objects and rows of uploads nobody claimed within 24 h (PENDING,
// UPLOADED) and of released files (DELETED).
type CleanupOrphans struct {
	store CleanupOrphansStore
	d     Deps
}

// NewCleanupOrphans returns the use case.
func NewCleanupOrphans(store CleanupOrphansStore, d Deps) *CleanupOrphans {
	return &CleanupOrphans{store: store, d: d}
}

// Run returns how many files went.
func (u *CleanupOrphans) Run(ctx context.Context) (int, error) {
	files, err := u.store.ListOrphans(ctx, u.d.Clock.Now().Add(-model.OrphanAge), cleanupBatch)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, f := range files {
		won, err := u.store.RetireDeletable(ctx, f.ID)
		if err != nil {
			return n, err
		}
		if !won {
			continue // an owner claimed it meanwhile; leave its object intact
		}
		if err := u.d.Uploads.Delete(ctx, f.StorageKey); err != nil {
			u.d.Log.WarnContext(ctx, "orphan object not deleted", "file", f.ID, "err", err)
			continue
		}
		if err := u.store.DeleteRetired(ctx, f.ID); err != nil {
			return n, err
		}
		n++
	}
	return n, nil
}
