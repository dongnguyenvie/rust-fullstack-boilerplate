package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/audit"
	"api/module/admin/model"
)

// ChangePasswordStore is what a password change needs from storage.
type ChangePasswordStore interface {
	accountReader
	failureStore
	// ChangePassword stores the hash, clears must-change and revokes the other sessions.
	ChangePassword(ctx context.Context, adminID, keepSessionID, hash string, at time.Time) error
}

// ChangePassword checks the current password, then ends every other session of the admin.
type ChangePassword struct {
	store ChangePasswordStore
	d     Deps
}

// NewChangePassword returns the use case.
func NewChangePassword(store ChangePasswordStore, d Deps) *ChangePassword {
	return &ChangePassword{store: store, d: d}
}

// Run replaces the password of the signed-in admin.
func (u *ChangePassword) Run(ctx context.Context, a reqctx.Admin, current, next string) error {
	admin, err := u.store.AccountByID(ctx, a.AdminID)
	if err != nil {
		return apperror.Internal(err)
	}
	if admin == nil {
		return model.ErrNotFound
	}
	if ok, _ := u.d.Hasher.Verify(current, admin.PasswordHash); !ok {
		return registerFailure(ctx, u.d, u.store, admin, "password")
	}
	if err := AssertStrongPassword(next); err != nil {
		return err
	}
	hash, err := u.d.Hasher.Hash(next)
	if err != nil {
		return apperror.Internal(err)
	}
	if err := u.store.ChangePassword(ctx, admin.ID, a.SessionID, hash, u.d.Clock.Now()); err != nil {
		return apperror.Internal(err)
	}
	_ = recordAudit(ctx, u.d, audit.Event{ActorID: admin.ID, EntityID: admin.ID, Action: model.ActionPasswordChange})
	return nil
}

// AssertStrongPassword refuses a password under the minimum length.
func AssertStrongPassword(password string) error {
	if len([]rune(password)) < model.PasswordMinLength {
		return model.ErrWeakPassword
	}
	return nil
}
