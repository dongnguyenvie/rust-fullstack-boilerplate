package biz

import "context"

// PhotoCountsStore is what the photo counts need from storage.
type PhotoCountsStore interface {
	CountActive(ctx context.Context, userID string) (int, error)
}

// PhotoCounts are the member's photo counts.
type PhotoCounts struct{ store PhotoCountsStore }

// NewPhotoCounts returns the use case.
func NewPhotoCounts(store PhotoCountsStore) *PhotoCounts { return &PhotoCounts{store: store} }

// Active is the member's photos not removed.
func (u *PhotoCounts) Active(ctx context.Context, userID string) (int, error) {
	return u.store.CountActive(ctx, userID)
}
