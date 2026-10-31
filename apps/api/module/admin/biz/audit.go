package biz

import (
	"context"

	"api/common/apperror"
	"api/component/audit"
	"api/module/admin/model"
)

// recordAudit writes an admin-account audit row. The error is already logged and an apperror;
// sign-in steps ignore it (the audit row never blocks a sign-in), account changes return it so
// the change rolls back with its row (ADM-3).
func recordAudit(ctx context.Context, d Deps, e audit.Event) error {
	ip, ua := clientOf(ctx)
	e.ActorIP, e.UserAgent = ip, ua
	e.EntityType = model.EntityAdminAccount
	if e.CreatedAt.IsZero() {
		e.CreatedAt = d.Clock.Now()
	}
	if err := d.Audit.Write(ctx, e); err != nil {
		d.Log.ErrorContext(ctx, "admin audit write failed", "action", e.Action, "err", err)
		return apperror.Internal(err)
	}
	return nil
}
