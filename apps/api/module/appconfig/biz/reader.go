package biz

import (
	"context"
	"time"

	"api/module/appconfig/model"
)

const (
	cacheTTL    = 60 * time.Second
	cacheKey    = "current"
	versionsKey = "versions"
	versionsTTL = 5 * time.Minute
)

// ReaderStore is what the shared settings reader needs from storage.
type ReaderStore interface {
	// GetOrCreateConfig reads the settings row, creating it with defaults on first read.
	GetOrCreateConfig(ctx context.Context) (model.AppConfig, error)
}

// reader is shared by the use cases (ENG-481): the cached settings row.
type reader struct {
	store ReaderStore
	d     Deps
}

func newReader(store ReaderStore, d Deps) reader { return reader{store: store, d: d} }

// settings returns the cached settings, reading the row on a miss.
func (r reader) settings(ctx context.Context) (model.Snapshot, error) {
	if snap, ok, err := r.d.Snapshot.Get(ctx, cacheKey); err == nil && ok {
		return snap, nil
	}
	row, err := r.store.GetOrCreateConfig(ctx)
	if err != nil {
		return model.Snapshot{}, err
	}
	snap := row.Snapshot()
	_ = r.d.Snapshot.Set(ctx, cacheKey, snap, cacheTTL)
	return snap, nil
}
