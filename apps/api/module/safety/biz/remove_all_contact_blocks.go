package biz

import "context"

// RemoveAllContactBlocksStore is what the removal needs from storage.
type RemoveAllContactBlocksStore interface {
	DeleteContactBlocks(ctx context.Context, ownerID string) error
}

// RemoveAllContactBlocks is SAF-52.
type RemoveAllContactBlocks struct{ store RemoveAllContactBlocksStore }

// NewRemoveAllContactBlocks returns the use case.
func NewRemoveAllContactBlocks(store RemoveAllContactBlocksStore) *RemoveAllContactBlocks {
	return &RemoveAllContactBlocks{store: store}
}

// Run deletes every hash the owner blocked.
func (u *RemoveAllContactBlocks) Run(ctx context.Context, ownerID string) error {
	return u.store.DeleteContactBlocks(ctx, ownerID)
}
