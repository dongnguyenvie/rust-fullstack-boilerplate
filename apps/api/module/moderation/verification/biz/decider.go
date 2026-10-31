package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// DeciderStore is what deciding a request needs from storage.
type DeciderStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	VerificationByID(ctx context.Context, id string) (*model.Verification, error)
	UpdateVerification(ctx context.Context, v *model.Verification) error
	// DecideVerification moves a PENDING request to APPROVED / REJECTED; false when decided first.
	DecideVerification(ctx context.Context, v *model.Verification, approve bool, at time.Time) (bool, error)
}

// decider records the decisions of the face check and of moderators.
type decider struct {
	store DeciderStore
	d     Deps
}

// decide records a decision: approving sets the badge and its photo snapshot in the same
// transaction (MOD-65); the audit entry follows the commit.
func (u decider) decide(ctx context.Context, v *model.Verification, approve bool, reason string, method enum.VerificationMethod, moderatorID string) error {
	now := u.d.Clock.Now()
	m := string(method)
	v.Method = &m
	if approve {
		v.Reason = nil
	} else {
		v.Reason = &reason
	}
	if moderatorID != "" {
		v.ReviewedByID = &moderatorID
	}
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		won, err := u.store.DecideVerification(ctx, v, approve, now)
		if err != nil {
			return err
		}
		if !won {
			return model.ErrAlreadyResolved
		}
		if approve {
			if err := u.d.Badges.SetVerified(ctx, v.UserID, now, v.PhotoIDs); err != nil {
				return err
			}
		}
		if err := u.d.Claims.DropClaims(ctx, enum.QueueItemTypeVerification, []string{v.ID}); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicVerificationDecided, model.VerificationDecided{RequestID: v.ID, UserID: v.UserID, Approved: approve})
	})
	if err != nil {
		return err
	}
	status, action := model.VerificationRejected, model.AuditVerifyReject
	if approve {
		status, action = model.VerificationApproved, model.AuditVerifyApprove
	}
	_ = u.d.Audit.Record(ctx, model.AuditEntry{Actor: moderatorID, Action: action, Entity: model.AuditEntityVerification, EntityID: v.ID, Target: v.UserID,
		Before: map[string]any{"status": model.VerificationPending},
		After:  map[string]any{"status": status, "reason": reason, "method": method, "userId": v.UserID, "similarity": v.Similarity}})
	return nil
}
