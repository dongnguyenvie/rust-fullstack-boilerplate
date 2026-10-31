package biz

import (
	"context"
	"slices"
	"strings"

	"api/internal/enum"
	"api/module/moderation/model"
)

// ReviewVerificationStore is what a moderator's decision needs from storage.
type ReviewVerificationStore interface {
	DeciderStore
	VerificationQueueStore
}

// ReviewVerification is a moderator's decision on a PENDING request (MOD-65): a rejection
// needs one of the reason keys.
type ReviewVerification struct {
	store   ReviewVerificationStore
	d       Deps
	decider decider
}

// NewReviewVerification returns the use case.
func NewReviewVerification(store ReviewVerificationStore, d Deps) *ReviewVerification {
	return &ReviewVerification{store: store, d: d, decider: decider{store: store, d: d}}
}

// Run decides the request and returns it as the queue shows it.
func (u *ReviewVerification) Run(ctx context.Context, actorID, requestID string, d enum.ModerationDecision, reason string) (RequestView, error) {
	v, err := u.store.VerificationByID(ctx, requestID)
	if err != nil {
		return RequestView{}, err
	}
	if v == nil {
		return RequestView{}, model.ErrNotFound
	}
	if v.Status != model.VerificationPending {
		return RequestView{}, model.ErrAlreadyResolved
	}
	key := strings.TrimSpace(reason)
	if d == enum.ModerationDecisionReject && !slices.Contains(model.VerificationRejectReasons, key) {
		return RequestView{}, model.ErrReasonRequired
	}
	if err := u.d.Claims.AssertFree(ctx, actorID, enum.QueueItemTypeVerification, []string{v.ID}); err != nil {
		return RequestView{}, err
	}
	if err := u.decider.decide(ctx, v, d == enum.ModerationDecisionApprove, key, enum.VerificationMethodManual, actorID); err != nil {
		return RequestView{}, err
	}
	updated, err := u.store.VerificationByID(ctx, v.ID)
	if err != nil || updated == nil {
		return RequestView{}, err
	}
	items, err := viewsOf(ctx, u.store, u.d, []model.Verification{*updated}, nil)
	if err != nil {
		return RequestView{}, err
	}
	return items[0], nil
}
