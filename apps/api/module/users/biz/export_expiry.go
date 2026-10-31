package biz

import (
	"context"
	"time"

	"api/module/users/model"
)

// ExportExpiryStore is what the expiry needs from storage.
type ExportExpiryStore interface {
	DueExports(ctx context.Context, now time.Time, limit int) ([]model.DataExport, error)
	MarkExportExpired(ctx context.Context, id string) error
}

// ExportExpiry is the hourly users.export-expiry schedule (ACC-144): expired files are deleted
// from storage; the row stays.
type ExportExpiry struct {
	store ExportExpiryStore
	d     Deps
}

// NewExportExpiry returns the use case.
func NewExportExpiry(store ExportExpiryStore, d Deps) *ExportExpiry {
	return &ExportExpiry{store: store, d: d}
}

// Run expires the due exports.
func (u *ExportExpiry) Run(ctx context.Context, _ []byte) error {
	due, err := u.store.DueExports(ctx, u.d.Clock.Now(), 200)
	if err != nil {
		return err
	}
	for _, r := range due {
		if r.StorageKey != nil {
			if err := u.d.Uploads.Delete(ctx, *r.StorageKey); err != nil {
				return err
			}
		}
		if err := u.store.MarkExportExpired(ctx, r.ID); err != nil {
			return err
		}
	}
	return nil
}
