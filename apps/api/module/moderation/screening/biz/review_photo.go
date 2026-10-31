package biz

import (
	"context"
	"strings"

	"api/internal/enum"
	"api/module/moderation/model"
)

// ReviewPhotoStore is what a moderator's decision needs from storage.
type ReviewPhotoStore interface {
	DeciderStore
	ReviewByID(ctx context.Context, id string) (*model.PhotoReview, error)
}

// ReviewPhoto is a moderator's decision on a queued screening (MOD-15).
type ReviewPhoto struct {
	store   ReviewPhotoStore
	d       Deps
	decider decider
}

// NewReviewPhoto returns the use case.
func NewReviewPhoto(store ReviewPhotoStore, d Deps) *ReviewPhoto {
	return &ReviewPhoto{store: store, d: d, decider: decider{store: store, d: d}}
}

// Run approves or rejects the screening reviewID; a rejection needs a reason key.
func (u *ReviewPhoto) Run(ctx context.Context, actorID, reviewID string, decisionOf enum.ModerationDecision, reason string) (PhotoView, error) {
	r, err := u.store.ReviewByID(ctx, reviewID)
	if err != nil {
		return PhotoView{}, err
	}
	if r == nil {
		return PhotoView{}, model.ErrNotFound
	}
	if r.Status != enum.PhotoReviewStatusNeedsReview && r.Status != enum.PhotoReviewStatusScreening {
		return PhotoView{}, model.ErrAlreadyResolved
	}
	key := strings.TrimSpace(reason)
	if decisionOf == enum.ModerationDecisionReject && key == "" {
		return PhotoView{}, model.ErrReasonRequired
	}
	if err := u.d.Claims.AssertFree(ctx, actorID, enum.QueueItemTypePhoto, []string{r.ID}); err != nil {
		return PhotoView{}, err
	}
	out := outcome{Status: enum.PhotoReviewStatusApproved}
	if decisionOf == enum.ModerationDecisionReject {
		out = outcome{enum.PhotoReviewStatusRejected, &key}
	}
	updated, err := u.decider.decide(ctx, r, out, decision{}, actorID)
	if err != nil {
		return PhotoView{}, err
	}
	return viewOf(ctx, u.d, *updated, 0, nil), nil
}
