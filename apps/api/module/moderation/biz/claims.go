package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// Claim is a moderator's hold on a queue item (MOD-12).
type Claim struct {
	ItemType      enum.QueueItemType `json:"itemType" enum:"PHOTO,REPORT,VERIFICATION"`
	ItemID        string             `json:"itemId"`
	ModeratorID   string             `json:"moderatorId"`
	ModeratorName string             `json:"moderatorName" doc:"The staff account's email: admin accounts carry no name"`
	ClaimedAt     time.Time          `json:"claimedAt"`
	ExpiresAt     time.Time          `json:"expiresAt"`
}

// ClaimItem takes or refreshes the caller's claim for another 30 minutes; CLAIMED when someone
// else holds a live one.
func (s *Service) ClaimItem(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemID string) (Claim, error) {
	exists, open, err := s.Store.ItemState(ctx, typ, itemID)
	if err != nil {
		return Claim{}, err
	}
	if !exists {
		return Claim{}, model.ErrNotFound
	}
	if !open {
		return Claim{}, model.ErrAlreadyResolved
	}
	now := s.Clock.Now()
	taken, err := s.Store.TakeClaim(ctx, typ, itemID, moderatorID, now.Add(model.ClaimTTL), now)
	if err != nil {
		return Claim{}, err
	}
	claims, err := s.ClaimsFor(ctx, typ, []string{itemID})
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

// ReleaseItem lets go of the caller's own claim.
func (s *Service) ReleaseItem(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemID string) error {
	return s.Store.ReleaseClaim(ctx, typ, itemID, moderatorID)
}

// AssertFree refuses a decision on an item someone else holds a live claim on.
func (s *Service) AssertFree(ctx context.Context, moderatorID string, typ enum.QueueItemType, itemIDs []string) error {
	if len(itemIDs) == 0 {
		return nil
	}
	rows, err := s.Store.LiveClaims(ctx, typ, itemIDs, s.Clock.Now())
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.ModeratorID != moderatorID {
			names, _ := s.Store.StaffEmails(ctx, []string{r.ModeratorID})
			return model.ErrClaimed(names[r.ModeratorID])
		}
	}
	return nil
}

// ClaimsFor are the live claims on items, by item id, with the holder's name.
func (s *Service) ClaimsFor(ctx context.Context, typ enum.QueueItemType, itemIDs []string) (map[string]Claim, error) {
	out := map[string]Claim{}
	if len(itemIDs) == 0 {
		return out, nil
	}
	rows, err := s.Store.LiveClaims(ctx, typ, itemIDs, s.Clock.Now())
	if err != nil || len(rows) == 0 {
		return out, err
	}
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.ModeratorID
	}
	names, err := s.Store.StaffEmails(ctx, ids)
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
func (s *Service) DropClaims(ctx context.Context, typ enum.QueueItemType, itemIDs []string) error {
	return s.Store.DropClaims(ctx, typ, itemIDs)
}

// SweepClaims deletes expired rows (they are already free; this keeps the table small).
func (s *Service) SweepClaims(ctx context.Context) error {
	return s.Store.SweepClaims(ctx, s.Clock.Now())
}
