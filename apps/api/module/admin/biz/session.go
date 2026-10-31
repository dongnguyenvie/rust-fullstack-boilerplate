package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/component/audit"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/admin/model"
)

// Me is the signed-in admin as the console needs it.
type Me struct {
	ID                 string
	Email              string
	Role               string
	Permissions        []string
	TotpEnabled        bool
	MustChangePassword bool
}

// Session is an access token with its refresh token.
type Session struct {
	AccessToken           string
	AccessTokenExpiresAt  time.Time
	RefreshToken          string
	RefreshTokenExpiresAt time.Time
	Admin                 Me
	RecoveryCodes         []string
}

func meOf(a *model.Account) Me {
	perms := make([]string, 0, len(enum.RolePermissions[enum.RoleName(a.Role)]))
	for _, p := range enum.RolePermissions[enum.RoleName(a.Role)] {
		perms = append(perms, string(p))
	}
	return Me{
		ID: a.ID, Email: a.Email, Role: a.Role, Permissions: perms,
		TotpEnabled: a.TotpEnabledAt != nil, MustChangePassword: a.MustChangePassword,
	}
}

// sessionStarter is what startSession stores.
type sessionStarter interface {
	// CreateSession stores s and resets the failure counters and last sign-in of its admin.
	CreateSession(ctx context.Context, s *model.Session, at time.Time) error
}

// startSession opens a session for a signed-in admin (shared by the TOTP steps).
func startSession(ctx context.Context, d Deps, store sessionStarter, admin *model.Account) (Session, error) {
	now := d.Clock.Now()
	refresh, err := randomToken()
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	ip, ua := clientOf(ctx)
	sess := &model.Session{
		ID: ids.New(), AdminID: admin.ID, RefreshTokenHash: refreshHash(refresh),
		ExpiresAt: now.Add(model.SessionTTL), LastUsedAt: now, IP: ptr(ip), UserAgent: ptr(ua), CreatedAt: now,
	}
	if err := store.CreateSession(ctx, sess, now); err != nil {
		return Session{}, apperror.Internal(err)
	}
	_ = recordAudit(ctx, d, audit.Event{ActorID: admin.ID, EntityID: admin.ID, Action: model.ActionSignIn})
	access, err := signAccess(d, admin.ID, sess.ID)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	return Session{
		AccessToken: access.Value, AccessTokenExpiresAt: access.ExpiresAt,
		RefreshToken: refresh, RefreshTokenExpiresAt: sess.ExpiresAt, Admin: meOf(admin),
	}, nil
}

func signAccess(d Deps, adminID, sessionID string) (tokenprovider.Token, error) {
	return d.Tokens.Issue(tokenprovider.Claims{
		Subject: adminID, SessionID: sessionID, Audience: tokenprovider.AudienceAdmin, IssuedAt: d.Clock.Now(),
	}, model.AccessTTL)
}
