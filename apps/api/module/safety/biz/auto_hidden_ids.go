package biz

import "context"

// AutoHiddenIDsStore is what the auto-hidden read needs from storage.
type AutoHiddenIDsStore interface {
	AutoHiddenIDs(ctx context.Context) ([]string, error)
}

// AutoHiddenIDs lists the members with an open AUTO_HIDDEN flag, out of every deck even when
// paused (SAF-37, SAF-40).
type AutoHiddenIDs struct{ store AutoHiddenIDsStore }

// NewAutoHiddenIDs returns the use case.
func NewAutoHiddenIDs(store AutoHiddenIDsStore) *AutoHiddenIDs { return &AutoHiddenIDs{store: store} }

// Run lists them.
func (u *AutoHiddenIDs) Run(ctx context.Context) ([]string, error) { return u.store.AutoHiddenIDs(ctx) }
