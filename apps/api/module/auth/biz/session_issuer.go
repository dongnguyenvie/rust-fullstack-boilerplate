package biz

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/component/tokenprovider"
	"api/module/auth/model"
	"api/module/auth/port"
)

// sessionWriter creates the device session.
type sessionWriter interface {
	// CreateSession replaces the device's previous session and revokes the oldest ones beyond
	// maxSessions, in one transaction; it returns the ids of the sessions it dropped.
	CreateSession(ctx context.Context, s model.Session, maxSessions int) ([]string, error)
}

// issued is a created or rotated session.
type issued struct {
	sessionID    string
	refreshToken string
	access       tokenprovider.Token
}

func hashToken(t string) string { return sha256Hex(t) }

func newRefreshToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func sessionCacheKey(id string) string { return "auth-session:" + id }

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// sessionIssuer is what the sign-in, refresh and start use cases share: starting a session, the
// access token and dropping the cached checks of ended sessions.
type sessionIssuer struct{ d Deps }

// create starts a session for the device (ACC-33, ACC-34).
func (s sessionIssuer) create(ctx context.Context, store sessionWriter, userID string, device port.DeviceInput, meta port.ClientMeta) (issued, error) {
	now := s.d.Clock.Now()
	refresh, err := newRefreshToken()
	if err != nil {
		return issued{}, err
	}
	row := model.Session{
		ID: ids.New(), UserID: userID, DeviceID: device.DeviceID, DeviceName: device.DeviceName,
		Platform: string(device.Platform), AppVersion: device.AppVersion, RefreshTokenHash: hashToken(refresh),
		ExpiresAt: now.Add(s.d.Settings.RefreshTTL), LastUsedAt: now, IP: optional(meta.IP), UserAgent: optional(meta.UserAgent),
		CreatedAt: now, UpdatedAt: now,
	}
	dropped, err := store.CreateSession(ctx, row, max(s.d.Settings.MaxSessions, 1))
	if err != nil {
		return issued{}, err
	}
	s.forget(ctx, dropped)
	access, err := s.signAccess(userID, row.ID, now)
	if err != nil {
		return issued{}, err
	}
	return issued{sessionID: row.ID, refreshToken: refresh, access: access}, nil
}

func (s sessionIssuer) signAccess(userID, sessionID string, now time.Time) (tokenprovider.Token, error) {
	return s.d.Tokens.Issue(tokenprovider.Claims{
		Subject: userID, SessionID: sessionID, Audience: tokenprovider.AudienceMember, ID: ids.New(), IssuedAt: now,
	}, s.d.Settings.AccessTTL)
}

// forget drops the cached session checks once the transaction ctx carries (if any) commits;
// entries expire within ActiveCacheTTL anyway.
func (s sessionIssuer) forget(ctx context.Context, sessionIDs []string) {
	if len(sessionIDs) == 0 {
		return
	}
	keys := make([]string, len(sessionIDs))
	for i, id := range sessionIDs {
		keys[i] = sessionCacheKey(id)
	}
	dbtx.AfterCommit(ctx, func(ctx context.Context) {
		if err := s.d.Cache.Delete(ctx, keys...); err != nil {
			s.d.Log.WarnContext(ctx, "auth: session cache not cleared", "err", err)
		}
	})
}
