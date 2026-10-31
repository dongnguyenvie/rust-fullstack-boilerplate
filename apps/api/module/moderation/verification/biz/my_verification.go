package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// MyVerificationStore is what the member's state needs from storage.
type MyVerificationStore interface {
	LatestVerification(ctx context.Context, userID string) (*model.Verification, error)
	RejectedVerificationsSince(ctx context.Context, userID string, since time.Time) (int, error)
}

// VerificationState is the member's verification state (MOD-63).
type VerificationState struct {
	Status enum.MemberVerificationStatus
	// Badge is true while the badge shows on the card (PRO-131).
	Badge      bool
	VerifiedAt *time.Time
	// Reason is the reason key of the last rejection while it is the latest outcome.
	Reason       *string
	AttemptsLeft int
}

// MyVerification is the member's verification state (MOD-63).
type MyVerification struct {
	store MyVerificationStore
	d     Deps
}

// NewMyVerification returns the use case.
func NewMyVerification(store MyVerificationStore, d Deps) *MyVerification {
	return &MyVerification{store: store, d: d}
}

// Run reads the member's state.
func (u *MyVerification) Run(ctx context.Context, userID string) (VerificationState, error) {
	return stateOf(ctx, u.store, u.d, userID)
}

// stateOf is the member's state: the badge, the latest outcome and the attempts left in 24 h.
func stateOf(ctx context.Context, store MyVerificationStore, d Deps, userID string) (VerificationState, error) {
	b, err := badgeOf(ctx, d, userID)
	if err != nil {
		return VerificationState{}, err
	}
	latest, err := store.LatestVerification(ctx, userID)
	if err != nil {
		return VerificationState{}, err
	}
	rejected, err := store.RejectedVerificationsSince(ctx, userID, d.Clock.Now().Add(-model.VerificationAttemptsWindow))
	if err != nil {
		return VerificationState{}, err
	}
	out := VerificationState{Status: enum.MemberVerificationStatusNone, Badge: b.valid(), VerifiedAt: b.verifiedAt,
		AttemptsLeft: max(model.MaxVerificationRejections-rejected, 0)}
	if latest != nil {
		out.Status = enum.MemberVerificationStatus(latest.Status)
		if latest.Status == model.VerificationRejected {
			out.Reason = latest.Reason
		}
	}
	return out, nil
}
