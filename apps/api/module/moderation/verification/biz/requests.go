package biz

import (
	"context"
	"slices"
	"time"

	"api/module/moderation/model"
)

// OwnedStore reads a member's own request.
type OwnedStore interface {
	OwnedVerification(ctx context.Context, userID, id string) (*model.Verification, error)
}

// owned is the member's request id, NOT_FOUND when it is someone else's, ALREADY_RESOLVED when
// status is set and the request is in another one.
func owned(ctx context.Context, store OwnedStore, userID, id, status string) (*model.Verification, error) {
	v, err := store.OwnedVerification(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	if v == nil {
		return nil, model.ErrNotFound
	}
	if status != "" && v.Status != status {
		return nil, model.ErrAlreadyResolved
	}
	return v, nil
}

// badge is the member's badge: when verified, the photos checked then and the current main photo.
type badge struct {
	verifiedAt *time.Time
	photoIDs   []string
	mainID     string
}

// valid is PRO-131: the badge holds while the current main photo is one of the photos checked.
func (b badge) valid() bool {
	return b.verifiedAt != nil && b.mainID != "" && slices.Contains(b.photoIDs, b.mainID)
}

// badgeOf reads the member's badge and main approved photo ("" without one).
func badgeOf(ctx context.Context, d Deps, userID string) (badge, error) {
	verifiedAt, photoIDs, err := d.Badges.VerificationBadge(ctx, userID)
	if err != nil {
		return badge{}, err
	}
	photos, err := d.Photos.ApprovedPhotosOf(ctx, userID)
	if err != nil {
		return badge{}, err
	}
	b := badge{verifiedAt: verifiedAt, photoIDs: photoIDs}
	if len(photos) > 0 {
		b.mainID = photos[0].ID
	}
	return b, nil
}
