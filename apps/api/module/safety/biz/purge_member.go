package biz

import "context"

// PurgeMemberStore is what the purge needs from storage.
type PurgeMemberStore interface {
	DeleteBlocksOf(ctx context.Context, userID string) error
	DeleteContactBlocks(ctx context.Context, ownerID string) error
	DeleteContactIndex(ctx context.Context, userID string) error
	DeleteConfirmationsOf(ctx context.Context, userID string) error
}

// PurgeMember is P2.7 / ACC-61 / SAF-52 on users.purged: blocks, contact blocks, the contact index
// and the "Send anyway" rows go with the account. Reports and evidence stay for moderation. It is
// idempotent (ENG-474).
type PurgeMember struct{ store PurgeMemberStore }

// NewPurgeMember returns the listener.
func NewPurgeMember(store PurgeMemberStore) *PurgeMember { return &PurgeMember{store: store} }

// Run deletes what the member left behind.
func (u *PurgeMember) Run(ctx context.Context, userID string) error {
	for _, f := range []func(context.Context, string) error{
		u.store.DeleteBlocksOf, u.store.DeleteContactBlocks, u.store.DeleteContactIndex, u.store.DeleteConfirmationsOf,
	} {
		if err := f(ctx, userID); err != nil {
			return err
		}
	}
	return nil
}
