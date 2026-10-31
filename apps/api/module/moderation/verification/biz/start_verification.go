package biz

import (
	"context"
	"math/rand/v2"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/moderation/model"
)

// StartVerificationStore is what opening a request needs from storage.
type StartVerificationStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	PendingVerification(ctx context.Context, userID string) (*model.Verification, error)
	RejectedVerificationsSince(ctx context.Context, userID string, since time.Time) (int, error)
	DeleteStartedVerifications(ctx context.Context, userID string, before *time.Time) error
	CreateVerification(ctx context.Context, v *model.Verification) error
}

// StartedVerification is a new request and the pose to strike (MOD-60).
type StartedVerification struct {
	ID   string
	Pose enum.VerificationPose
}

// StartVerification opens a request with a random pose (MOD-60, MOD-61); a STARTED request of the
// member is replaced.
type StartVerification struct {
	store StartVerificationStore
	d     Deps
}

// NewStartVerification returns the use case.
func NewStartVerification(store StartVerificationStore, d Deps) *StartVerification {
	return &StartVerification{store: store, d: d}
}

// Run opens the member's request.
func (u *StartVerification) Run(ctx context.Context, userID string) (StartedVerification, error) {
	states, err := u.d.Members.States(ctx, []string{userID})
	if err != nil {
		return StartedVerification{}, err
	}
	if st := states[userID]; !st.Exists || st.Status != enum.MemberStatusActive {
		return StartedVerification{}, model.ErrNotEligible
	}
	b, err := badgeOf(ctx, u.d, userID)
	if err != nil {
		return StartedVerification{}, err
	}
	pending, err := u.store.PendingVerification(ctx, userID)
	if err != nil {
		return StartedVerification{}, err
	}
	rejected, err := u.store.RejectedVerificationsSince(ctx, userID, u.d.Clock.Now().Add(-model.VerificationAttemptsWindow))
	if err != nil {
		return StartedVerification{}, err
	}
	switch {
	case b.valid():
		return StartedVerification{}, model.ErrAlreadyVerified
	case pending != nil:
		return StartedVerification{}, model.ErrAlreadyPending
	case b.mainID == "":
		return StartedVerification{}, model.ErrNoApprovedPhoto
	case rejected >= model.MaxVerificationRejections:
		return StartedVerification{}, model.ErrTooManyAttempts
	}
	pose := enum.VerificationPoseValues[rand.IntN(len(enum.VerificationPoseValues))] //nolint:gosec // a pose is not a secret
	now := u.d.Clock.Now()
	v := model.Verification{ID: ids.New(), UserID: userID, Pose: string(pose), Status: model.VerificationStarted, CreatedAt: now, UpdatedAt: now}
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.DeleteStartedVerifications(ctx, userID, nil); err != nil {
			return err
		}
		return u.store.CreateVerification(ctx, &v)
	})
	return StartedVerification{ID: v.ID, Pose: pose}, err
}
