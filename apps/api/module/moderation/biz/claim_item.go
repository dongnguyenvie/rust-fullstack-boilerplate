package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// ClaimItemStore is what taking a claim needs from storage.
type ClaimItemStore interface {
	ClaimsStore
	TakeClaim(ctx context.Context, itemType enum.QueueItemType, itemID, moderatorID string, expires, now time.Time) (bool, error)
	// ItemState is the open state of a photo review or a verification request: exists, open.
	ItemState(ctx context.Context, itemType enum.QueueItemType, itemID string) (exists, open bool, err error)
}

// ClaimItem takes or refreshes the caller's claim for another 30 minutes (MOD-12).
type ClaimItem struct {
	store  ClaimItemStore
	claims *Claims
	d      Deps
}

// NewClaimItem returns the use case.
func NewClaimItem(store ClaimItemStore, d Deps) *ClaimItem {
	return &ClaimItem{store: store, claims: NewClaims(store, d), d: d}
}

// Run returns the claim; CLAIMED when someone else holds a live one.
func (u *ClaimItem) Run(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemID string) (Claim, error) {
	exists, open, err := u.state(ctx, typ, itemID)
	if err != nil {
		return Claim{}, err
	}
	if !exists {
		return Claim{}, model.ErrNotFound
	}
	if !open {
		return Claim{}, model.ErrAlreadyResolved
	}
	now := u.d.Clock.Now()
	taken, err := u.store.TakeClaim(ctx, typ, itemID, moderatorID, now.Add(model.ClaimTTL), now)
	if err != nil {
		return Claim{}, err
	}
	claims, err := u.claims.ClaimsFor(ctx, typ, []string{itemID})
	if err != nil {
		return Claim{}, err
	}
	c, ok := claims[itemID]
	if !taken || !ok {
		holder := ""
		if ok {
			holder = c.ModeratorName
		}
		return Claim{}, model.ErrClaimed(holder)
	}
	return c, nil
}

// state is the open state of the item: photo reviews and verification requests are this
// module's, reports are safety's.
func (u *ClaimItem) state(ctx context.Context, typ enum.QueueItemType, itemID string) (exists, open bool, err error) {
	if typ == enum.QueueItemTypePhoto || typ == enum.QueueItemTypeVerification {
		return u.store.ItemState(ctx, typ, itemID)
	}
	r, err := u.d.Reports.Report(ctx, itemID)
	if err != nil || r == nil {
		return false, false, err
	}
	return true, isOpenReport(r.Status), nil
}
