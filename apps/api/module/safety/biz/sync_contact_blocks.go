package biz

import (
	"context"
	"regexp"

	"api/common/ids"
	"api/module/safety/model"
)

var hashRe = regexp.MustCompile(`^[0-9a-f]{64}$`)

// ContactHash is one uploaded hash.
type ContactHash struct {
	Kind string
	Hash string
}

// SyncContactBlocksStore is what the sync needs from storage.
type SyncContactBlocksStore interface {
	ContactBlocksStore
	ReplaceContactBlocks(ctx context.Context, ownerID string, rows []model.ContactBlock) error
}

// SyncContactBlocks is SAF-48..51: replaces the whole set in one transaction.
type SyncContactBlocks struct {
	store   SyncContactBlocksStore
	summary *ContactBlocks
	d       Deps
}

// NewSyncContactBlocks returns the use case.
func NewSyncContactBlocks(store SyncContactBlocksStore, d Deps) *SyncContactBlocks {
	return &SyncContactBlocks{store: store, summary: NewContactBlocks(store), d: d}
}

// Run replaces the owner's set and returns the new summary.
func (u *SyncContactBlocks) Run(ctx context.Context, ownerID, pepperVersion string, hashes []ContactHash) (ContactBlockSummary, error) {
	if pepperVersion != model.PepperVersion {
		return ContactBlockSummary{}, model.ErrPepperOutdated
	}
	if len(hashes) > model.MaxHashes {
		return ContactBlockSummary{}, model.ErrInvalidHashes
	}
	now := u.d.Clock.Now()
	seen := map[string]bool{}
	rows := make([]model.ContactBlock, 0, len(hashes))
	for _, h := range hashes {
		if (h.Kind != model.ContactPhone && h.Kind != model.ContactEmail) || !hashRe.MatchString(h.Hash) {
			return ContactBlockSummary{}, model.ErrInvalidHashes
		}
		if k := h.Kind + ":" + h.Hash; !seen[k] {
			seen[k] = true
			rows = append(rows, model.ContactBlock{ID: ids.New(), OwnerID: ownerID, Kind: h.Kind, Hash: h.Hash, PepperVersion: pepperVersion, CreatedAt: now})
		}
	}
	if err := u.store.ReplaceContactBlocks(ctx, ownerID, rows); err != nil {
		return ContactBlockSummary{}, err
	}
	return u.summary.Run(ctx, ownerID)
}
