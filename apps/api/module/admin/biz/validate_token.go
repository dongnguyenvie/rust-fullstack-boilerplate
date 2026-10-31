package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/tokenprovider"
	"api/module/admin/model"
)

// ValidateTokenStore is what the token validation needs from storage.
type ValidateTokenStore interface {
	// LiveAccount returns the admin of a session that is unrevoked and unexpired, or nil.
	LiveAccount(ctx context.Context, adminID, sessionID string, now time.Time) (*model.Account, error)
}

// ValidateToken implements middleware.AdminValidator: the token proves who and which session; the
// account (still active, authenticator enrolled) and the session (not revoked or expired) are
// read live, so a disabled admin or a role change applies on the next request.
type ValidateToken struct {
	store ValidateTokenStore
	d     Deps
}

// NewValidateToken returns the use case.
func NewValidateToken(store ValidateTokenStore, d Deps) *ValidateToken {
	return &ValidateToken{store: store, d: d}
}

// ValidateAdminToken refuses an admin on a temporary password (ADM-20).
func (u *ValidateToken) ValidateAdminToken(ctx context.Context, token string) (reqctx.Admin, error) {
	return u.validate(ctx, token, false)
}

// ValidateAdminTokenAllowTemporary is ValidateAdminToken for me, sign-out and change-password.
func (u *ValidateToken) ValidateAdminTokenAllowTemporary(ctx context.Context, token string) (reqctx.Admin, error) {
	return u.validate(ctx, token, true)
}

func (u *ValidateToken) validate(ctx context.Context, token string, allowTemporary bool) (reqctx.Admin, error) {
	claims, err := u.d.Tokens.Parse(token, tokenprovider.AudienceAdmin)
	if err != nil || claims.Subject == "" || claims.SessionID == "" {
		return reqctx.Admin{}, apperror.Unauthenticated("invalid or expired token")
	}
	admin, err := u.store.LiveAccount(ctx, claims.Subject, claims.SessionID, u.d.Clock.Now())
	if err != nil {
		return reqctx.Admin{}, apperror.Internal(err)
	}
	if admin == nil || admin.TotpEnabledAt == nil {
		return reqctx.Admin{}, model.ErrSessionRevoked
	}
	if admin.MustChangePassword && !allowTemporary {
		return reqctx.Admin{}, model.ErrPasswordChangeRequired
	}
	return reqctx.Admin{AdminID: admin.ID, SessionID: claims.SessionID, Role: admin.Role}, nil
}
