package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// Claim is a moderator's hold on a queue item (MOD-12).
type Claim struct {
	ItemType enum.QueueItemType
	ItemID   string
	// ModeratorID holds the claim; ModeratorName is the staff account's email (admin accounts
	// carry no name).
	ModeratorID   string
	ModeratorName string
	ClaimedAt     time.Time
	ExpiresAt     time.Time
}

// Staff are the staff accounts (admin): moderators carry no name, the console shows their email.
type Staff interface {
	StaffEmails(ctx context.Context, ids []string) (map[string]string, error)
}

// ClaimsStore is what the claims need from storage.
type ClaimsStore interface {
	LiveClaims(ctx context.Context, itemType enum.QueueItemType, itemIDs []string, now time.Time) ([]model.Claim, error)
	DropClaims(ctx context.Context, itemType enum.QueueItemType, itemIDs []string) error
}

// Claims are the moderators' live holds on queue items (MOD-12), shared by the queues, the
// report resolution and the screening and verification sub-folders (their Claims).
type Claims struct {
	store ClaimsStore
	d     Deps
}

// NewClaims returns the use case.
func NewClaims(store ClaimsStore, d Deps) *Claims { return &Claims{store: store, d: d} }

// AssertFree refuses a decision on an item someone else holds a live claim on.
func (u *Claims) AssertFree(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemIDs []string) error {
	if len(itemIDs) == 0 {
		return nil
	}
	rows, err := u.store.LiveClaims(ctx, typ, itemIDs, u.d.Clock.Now())
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.ModeratorID != moderatorID {
			names, _ := u.d.Staff.StaffEmails(ctx, []string{r.ModeratorID})
			return model.ErrClaimed(names[r.ModeratorID])
		}
	}
	return nil
}

// ClaimsFor are the live claims on items, by item id, with the holder's name.
func (u *Claims) ClaimsFor(ctx context.Context, typ enum.QueueItemType, itemIDs []string) (map[string]Claim, error) {
	out := map[string]Claim{}
	if len(itemIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.LiveClaims(ctx, typ, itemIDs, u.d.Clock.Now())
	if err != nil || len(rows) == 0 {
		return out, err
	}
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.ModeratorID
	}
	names, err := u.d.Staff.StaffEmails(ctx, ids)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.ItemID] = Claim{ItemType: typ, ItemID: r.ItemID, ModeratorID: r.ModeratorID, ModeratorName: names[r.ModeratorID], ClaimedAt: r.CreatedAt, ExpiresAt: r.ExpiresAt}
	}
	return out, nil
}

// DropClaims frees items that were decided; with the ctx of the decision it joins its
// transaction.
func (u *Claims) DropClaims(ctx context.Context, typ enum.QueueItemType, itemIDs []string) error {
	if len(itemIDs) == 0 {
		return nil
	}
	return u.store.DropClaims(ctx, typ, itemIDs)
}
