package biz

import (
	"context"

	"api/module/moderation/model"
)

// VerificationOutcomeStore reads one request.
type VerificationOutcomeStore interface {
	VerificationByID(ctx context.Context, id string) (*model.Verification, error)
}

// Outcome is the decision of a verification request (the push of NTF-27).
type Outcome struct {
	UserID string
	// Decided is true once the request was approved or rejected.
	Decided  bool
	Approved bool
}

// VerificationOutcome reads the decision of a request for the notifications push gate.
type VerificationOutcome struct{ store VerificationOutcomeStore }

// NewVerificationOutcome returns the use case.
func NewVerificationOutcome(store VerificationOutcomeStore) *VerificationOutcome {
	return &VerificationOutcome{store: store}
}

// Run reads request id; ok false when there is none.
func (u *VerificationOutcome) Run(ctx context.Context, id string) (Outcome, bool, error) {
	v, err := u.store.VerificationByID(ctx, id)
	if err != nil || v == nil {
		return Outcome{}, false, err
	}
	return Outcome{
		UserID:   v.UserID,
		Decided:  v.Status == model.VerificationApproved || v.Status == model.VerificationRejected,
		Approved: v.Status == model.VerificationApproved,
	}, true, nil
}
