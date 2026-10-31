package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/audit"
	"api/module/admin/model"
)

// SignOutStore is what sign-out needs from storage.
type SignOutStore interface {
	RevokeSession(ctx context.Context, id string, at time.Time) error
}

// SignOut revokes the session of the request.
type SignOut struct {
	store SignOutStore
	d     Deps
}

// NewSignOut returns the use case.
func NewSignOut(store SignOutStore, d Deps) *SignOut { return &SignOut{store: store, d: d} }

// Run ends the admin's current session.
func (u *SignOut) Run(ctx context.Context, a reqctx.Admin) error {
	if err := u.store.RevokeSession(ctx, a.SessionID, u.d.Clock.Now()); err != nil {
		return apperror.Internal(err)
	}
	_ = recordAudit(ctx, u.d, audit.Event{ActorID: a.AdminID, EntityID: a.AdminID, Action: model.ActionSignOut})
	return nil
}
