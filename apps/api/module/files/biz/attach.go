package biz

import "context"

// AttachStore is what Attach needs from storage.
type AttachStore interface {
	// Claim moves UPLOADED to ATTACHED for the owner and reports whether it did.
	Claim(ctx context.Context, id, userID string) (bool, error)
}

// Attach claims a confirmed upload for a feature row.
type Attach struct{ store AttachStore }

// NewAttach returns the use case.
func NewAttach(store AttachStore, _ Deps) *Attach { return &Attach{store: store} }

// Run is false when the file is not the user's or is not UPLOADED.
func (u *Attach) Run(ctx context.Context, id, userID string) (bool, error) {
	return u.store.Claim(ctx, id, userID)
}
