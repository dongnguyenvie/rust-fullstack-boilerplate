package biz

import (
	"context"
	"time"

	"api/module/files/model"
)

const cleanupBatch = 100

type cleanupStore interface {
	// ListOrphans returns up to limit files in a deletable status created before cutoff, oldest first.
	ListOrphans(ctx context.Context, cutoff time.Time, limit int) ([]model.File, error)
	// Retire is declared in attachStore; Delete removes a DELETED row.
	DeleteRetired(ctx context.Context, id string) error
	// RetireDeletable moves a deletable file to DELETED and reports whether this call did it.
	RetireDeletable(ctx context.Context, id string) (bool, error)
}

// CleanupOrphans deletes the objects and rows of uploads nobody claimed within 24 h (PENDING,
// UPLOADED) and of released files (DELETED). It returns how many files went.
func (s *Service) CleanupOrphans(ctx context.Context) (int, error) {
	files, err := s.store.ListOrphans(ctx, s.clock.Now().Add(-model.OrphanAge), cleanupBatch)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, f := range files {
		won, err := s.store.RetireDeletable(ctx, f.ID)
		if err != nil {
			return n, err
		}
		if !won {
			continue // an owner claimed it meanwhile; leave its object intact
		}
		if err := s.uploads.Delete(ctx, f.StorageKey); err != nil {
			s.log.WarnContext(ctx, "orphan object not deleted", "file", f.ID, "err", err)
			continue
		}
		if err := s.store.DeleteRetired(ctx, f.ID); err != nil {
			return n, err
		}
		n++
	}
	return n, nil
}
