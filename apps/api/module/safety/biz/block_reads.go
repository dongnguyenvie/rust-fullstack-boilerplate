package biz

import "context"

// BlockReadsStore is what the block reads need from storage.
type BlockReadsStore interface {
	BlockedAmong(ctx context.Context, viewerID string, ids []string) ([]string, error)
	BlockedIDs(ctx context.Context, userID string) ([]string, error)
	IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error)
}

// BlockReads answers the other modules' block checks (SAF-40): a block counts either way.
type BlockReads struct{ store BlockReadsStore }

// NewBlockReads returns the use case.
func NewBlockReads(store BlockReadsStore) *BlockReads { return &BlockReads{store: store} }

// BlockedAmong is the subset of userIDs in a block with the viewer, either way.
func (u *BlockReads) BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.BlockedAmong(ctx, viewerID, userIDs)
	for _, id := range rows {
		out[id] = true
	}
	return out, err
}

// BlockedIDs are the members in a block with userID, either way.
func (u *BlockReads) BlockedIDs(ctx context.Context, userID string) ([]string, error) {
	return u.store.BlockedIDs(ctx, userID)
}

// IsBlockedEitherWay reports a block between a and b.
func (u *BlockReads) IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error) {
	return u.store.IsBlockedEitherWay(ctx, a, b)
}
