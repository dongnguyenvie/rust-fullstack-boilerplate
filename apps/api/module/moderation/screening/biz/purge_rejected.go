package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// purgeRejectedMax is how many rejected images one daily run purges.
const purgeRejectedMax = 500

// PurgeRejectedStore is what the purge needs from storage.
type PurgeRejectedStore interface {
	RejectedDue(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error)
	MarkPurged(ctx context.Context, reviewID string, at time.Time) error
}

// Removals take a still rejected photo or video off the profile (photos).
type Removals interface {
	RemoveRejected(ctx context.Context, photoID string) (bool, error)
	RemoveRejectedVideo(ctx context.Context, videoID string) (bool, error)
}

// PurgeRejected deletes the rejected copy 30 days after the decision and takes a profile photo or
// video that is still rejected off the profile (MOD-7); the 03:00 schedule runs it.
type PurgeRejected struct {
	store PurgeRejectedStore
	d     Deps
}

// NewPurgeRejected returns the use case.
func NewPurgeRejected(store PurgeRejectedStore, d Deps) *PurgeRejected {
	return &PurgeRejected{store: store, d: d}
}

// Run purges what is due; a failure on one image is logged and the others go on.
func (u *PurgeRejected) Run(ctx context.Context) error {
	rows, err := u.store.RejectedDue(ctx, u.d.Clock.Now().Add(-model.RejectedRetention), purgeRejectedMax)
	if err != nil {
		return err
	}
	for i := range rows {
		if err := u.purge(ctx, &rows[i]); err != nil {
			u.d.Log.WarnContext(ctx, "moderation: purging a rejected image failed", "reviewId", rows[i].ID, "err", err)
		}
	}
	return nil
}

func (u *PurgeRejected) purge(ctx context.Context, r *model.PhotoReview) error {
	if r.HeldKey != nil {
		if err := u.d.Signer.Delete(ctx, *r.HeldKey); err != nil {
			return err
		}
	}
	var err error
	switch {
	case r.Kind == enum.PhotoReviewKindProfile && r.PhotoID != nil:
		_, err = u.d.Removals.RemoveRejected(ctx, *r.PhotoID)
	case r.Kind == enum.PhotoReviewKindVideo && r.VideoID != nil:
		_, err = u.d.Removals.RemoveRejectedVideo(ctx, *r.VideoID)
	}
	if err != nil {
		return err
	}
	return u.store.MarkPurged(ctx, r.ID, u.d.Clock.Now())
}
