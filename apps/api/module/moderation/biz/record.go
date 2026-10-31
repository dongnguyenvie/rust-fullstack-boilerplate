package biz

import (
	"context"

	"api/common/reqctx"
	"api/component/audit"
	"api/module/moderation/model"
)

// Recorder writes the admin audit entry of a decision (the screening and verification
// sub-folders use it too, as their Auditor).
type Recorder struct{ d Deps }

// NewRecorder returns the use case.
func NewRecorder(d Deps) *Recorder { return &Recorder{d: d} }

// Record appends the entry; a failure is logged and returned (the audit writer owns its
// connection, so callers record after the decision committed).
func (u *Recorder) Record(ctx context.Context, e model.AuditEntry) error {
	c := reqctx.ClientFrom(ctx)
	err := u.d.Audit.Write(ctx, audit.Event{
		ActorID: e.Actor, Action: e.Action, EntityType: e.Entity, EntityID: e.EntityID, TargetUserID: e.Target,
		RequestID: reqctx.RequestID(ctx), BeforeState: e.Before, AfterState: e.After,
		ActorIP: c.IP, UserAgent: c.UserAgent, CreatedAt: u.d.Clock.Now(),
	})
	if err != nil {
		u.d.Log.ErrorContext(ctx, "moderation: audit entry failed", "action", e.Action, "entity", e.EntityID, "err", err)
	}
	return err
}
