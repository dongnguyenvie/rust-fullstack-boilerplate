package biz

import "context"

// PurgeMemberStore is what the purge needs from storage.
type PurgeMemberStore interface {
	DeleteBlocksOf(ctx context.Context, userID string) error
}

// PurgeMember is P2.7 / ACC-61 on users.purged: the member's blocks go with the account. Reports
// and evidence stay for moderation. It is idempotent (ENG-474).
type PurgeMember struct{ store PurgeMemberStore }

// NewPurgeMember returns the listener.
func NewPurgeMember(store PurgeMemberStore) *PurgeMember { return &PurgeMember{store: store} }

// Run deletes what the member left behind.
func (u *PurgeMember) Run(ctx context.Context, userID string) error {
	return u.store.DeleteBlocksOf(ctx, userID)
}
