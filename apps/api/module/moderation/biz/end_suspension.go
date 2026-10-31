package biz

import (
	"context"

	"api/internal/enum"
	"api/module/moderation/model"
)

// EndSuspensionStore is what ending a suspension needs from storage.
type EndSuspensionStore interface {
	// LatestAction is the member's newest action of a type, nil when none.
	LatestAction(ctx context.Context, userID string, typ enum.ModerationActionType) (*model.Action, error)
}

// EndSuspension ends a suspension at its time, conversations intact (MOD-32): the delayed job, the
// hourly sweep for lost jobs and the lazy check of a sign-in.
type EndSuspension struct {
	store EndSuspensionStore
	audit *Recorder
	d     Deps
}

// NewEndSuspension returns the use case.
func NewEndSuspension(store EndSuspensionStore, d Deps) *EndSuspension {
	return &EndSuspension{store: store, audit: NewRecorder(d), d: d}
}

// Run ends the member's suspension if it ran out. With an actionID, a later suspension or a
// restore makes it a no-op.
func (u *EndSuspension) Run(ctx context.Context, userID, actionID string) (bool, error) {
	states, err := u.d.Accounts.States(ctx, []string{userID})
	if err != nil {
		return false, err
	}
	st := states[userID]
	if !st.Exists || st.Status != enum.MemberStatusSuspended || st.SuspendedUntil == nil || st.SuspendedUntil.After(u.d.Clock.Now()) {
		return false, nil
	}
	if actionID != "" {
		latest, err := u.store.LatestAction(ctx, userID, enum.ModerationActionTypeSuspend)
		if err != nil {
			return false, err
		}
		if latest != nil && latest.ID != actionID {
			return false, nil
		}
	}
	if err := u.d.Accounts.SetStatus(ctx, userID, enum.MemberStatusActive, nil); err != nil {
		return false, err
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Action: auditActions[enum.ModerationActionTypeRestore], Entity: model.AuditEntityUser, EntityID: userID,
		Before: map[string]any{"status": enum.MemberStatusSuspended, "suspendedUntil": st.SuspendedUntil},
		After:  map[string]any{"status": enum.MemberStatusActive, "suspendedUntil": nil, "reason": "suspension_expired", "actionId": actionID}})
	return true, nil
}

// Sweep is the hourly backstop for lost expiry jobs (model.JobSweepSuspension).
func (u *EndSuspension) Sweep(ctx context.Context) error {
	list, err := u.d.Accounts.ExpiredSuspensions(ctx, u.d.Clock.Now(), 500)
	if err != nil {
		return err
	}
	for _, id := range list {
		if _, err := u.Run(ctx, id, ""); err != nil {
			u.d.Log.WarnContext(ctx, "moderation: ending a suspension failed", "userId", id, "err", err)
		}
	}
	return nil
}
