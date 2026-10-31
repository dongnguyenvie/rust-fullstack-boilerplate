package biz

import "context"

// ReleaseStore is what Release needs from storage.
type ReleaseStore interface {
	// Retire moves ATTACHED to DELETED (the orphan cleanup removes it later).
	Retire(ctx context.Context, id string) error
}

// Release hands an attached file back to the orphan cleanup.
type Release struct{ store ReleaseStore }

// NewRelease returns the use case.
func NewRelease(store ReleaseStore, _ Deps) *Release { return &Release{store: store} }

// Run marks the file DELETED; the cleanup deletes the object and the row on its next run after
// 24 h counted from the upload.
func (u *Release) Run(ctx context.Context, id string) error { return u.store.Retire(ctx, id) }
