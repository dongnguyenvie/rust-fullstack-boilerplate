package biz

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"time"

	"api/common/ids"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// SessionStore persists device sessions (ACC-30..39).
type SessionStore interface {
	// CreateSession replaces the device's previous session and revokes the oldest ones beyond
	// maxSessions, in one transaction; it returns the ids of the sessions it dropped.
	CreateSession(ctx context.Context, s model.Session, maxSessions int) ([]string, error)
	// FindSessionByRefreshHash finds the session whose current or previous refresh hash is hash.
	FindSessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error)
	// RotateSession swaps the refresh hash if it is still oldHash and the session is live.
	RotateSession(ctx context.Context, id, oldHash, newHash string, expiresAt, now time.Time, meta port.ClientMeta) (bool, error)
	FindSession(ctx context.Context, id string) (*model.Session, error)
	RevokeSession(ctx context.Context, id string, now time.Time) error
	RevokeOwnSession(ctx context.Context, userID, id string, now time.Time) (bool, error)
	RevokeAllSessions(ctx context.Context, userID string, now time.Time) ([]string, error)
	ListActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error)
	FindMember(ctx context.Context, id string) (*model.Member, error)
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

// createSession starts a session for the device (ACC-33, ACC-34).
func (s *Service) createSession(ctx context.Context, userID string, device port.DeviceInput, meta port.ClientMeta) (issued, error) {
	now := s.Clock.Now()
	refresh, err := newRefreshToken()
	if err != nil {
		return issued{}, err
	}
	row := model.Session{
		ID: ids.New(), UserID: userID, DeviceID: device.DeviceID, DeviceName: device.DeviceName,
		Platform: string(device.Platform), AppVersion: device.AppVersion, RefreshTokenHash: hashToken(refresh),
		ExpiresAt: now.Add(s.Settings.RefreshTTL), LastUsedAt: now, IP: optional(meta.IP), UserAgent: optional(meta.UserAgent),
		CreatedAt: now, UpdatedAt: now,
	}
	dropped, err := s.Store.CreateSession(ctx, row, max(s.Settings.MaxSessions, 1))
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

func (s *Service) signAccess(userID, sessionID string, now time.Time) (tokenprovider.Token, error) {
	return s.Tokens.Issue(tokenprovider.Claims{
		Subject: userID, SessionID: sessionID, Audience: tokenprovider.AudienceMember, ID: ids.New(), IssuedAt: now,
	}, s.Settings.AccessTTL)
}

// RefreshSession rotates the refresh token; presenting a rotated one revokes the session (ACC-32).
func (s *Service) RefreshSession(ctx context.Context, refreshToken, deviceID string, meta port.ClientMeta) (port.AuthPayload, error) {
	hash := hashToken(refreshToken)
	sess, err := s.Store.FindSessionByRefreshHash(ctx, hash)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if sess == nil {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	now := s.Clock.Now()
	if sess.RefreshTokenHash != hash {
		if err := s.revoke(ctx, sess.ID); err != nil {
			return port.AuthPayload{}, err
		}
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	if sess.RevokedAt != nil || !sess.ExpiresAt.After(now) || sess.DeviceID != deviceID {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	member, err := s.Store.FindMember(ctx, sess.UserID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if member == nil {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	if err := assertSignInAllowed(member, now); err != nil {
		return port.AuthPayload{}, err
	}
	next, err := newRefreshToken()
	if err != nil {
		return port.AuthPayload{}, err
	}
	ok, err := s.Store.RotateSession(ctx, sess.ID, hash, hashToken(next), now.Add(s.Settings.RefreshTTL), now, meta)
	if err != nil {
		return port.AuthPayload{}, err
	}
	// A concurrent refresh with the same token won the rotation.
	if !ok {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	access, err := s.signAccess(sess.UserID, sess.ID, now)
	if err != nil {
		return port.AuthPayload{}, err
	}
	needs, err := s.HasCurrentConsent(ctx, member.ID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return port.AuthPayload{
		AccessToken: access.Value, RefreshToken: next, AccessTokenExpiresAt: access.ExpiresAt,
		User: toAuthUser(member), NeedsConsent: !needs,
	}, nil
}

// StartSession opens a session for a member (the restore of a deleted account, ACC-62).
func (s *Service) StartSession(ctx context.Context, userID string, device port.DeviceInput, meta port.ClientMeta) (port.AuthPayload, error) {
	member, err := s.Store.FindMember(ctx, userID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if member == nil {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	sess, err := s.createSession(ctx, userID, device, meta)
	if err != nil {
		return port.AuthPayload{}, err
	}
	has, err := s.HasCurrentConsent(ctx, userID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return port.AuthPayload{
		AccessToken: sess.access.Value, RefreshToken: sess.refreshToken, AccessTokenExpiresAt: sess.access.ExpiresAt,
		User: toAuthUser(member), NeedsConsent: !has,
	}, nil
}

// MemberSession is one of the member's live sessions.
type MemberSession struct {
	model.Session
	IsCurrent bool
}

// MySessions lists the live sessions, most recently used first.
func (s *Service) MySessions(ctx context.Context, userID, currentSessionID string) ([]MemberSession, error) {
	rows, err := s.Store.ListActiveSessions(ctx, userID, s.Clock.Now())
	if err != nil {
		return nil, err
	}
	out := make([]MemberSession, len(rows))
	for i, r := range rows {
		out[i] = MemberSession{Session: r, IsCurrent: r.ID == currentSessionID}
	}
	return out, nil
}

// SignOut ends the current device's session.
func (s *Service) SignOut(ctx context.Context, sessionID string) error {
	sess, err := s.Store.FindSession(ctx, sessionID)
	if err != nil {
		return err
	}
	if err := s.revoke(ctx, sessionID); err != nil {
		return err
	}
	if sess != nil {
		return s.Events.Publish(ctx, model.TopicSignedOut, model.SignedOutEvent{UserID: sess.UserID, DeviceID: sess.DeviceID})
	}
	return nil
}

// SignOutEverywhere ends every session of the member.
func (s *Service) SignOutEverywhere(ctx context.Context, userID string) error {
	if err := s.RevokeAllSessions(ctx, userID); err != nil {
		return err
	}
	return s.Events.Publish(ctx, model.TopicSignedOutEverywhere, model.SignedOutEverywhereEvent{UserID: userID})
}

// RevokeSession ends one of the member's own sessions; false when it is not theirs or already ended.
func (s *Service) RevokeSession(ctx context.Context, userID, sessionID string) (bool, error) {
	sess, err := s.Store.FindSession(ctx, sessionID)
	if err != nil {
		return false, err
	}
	revoked, err := s.Store.RevokeOwnSession(ctx, userID, sessionID, s.Clock.Now())
	if err != nil {
		return false, err
	}
	s.forget(ctx, []string{sessionID})
	if revoked && sess != nil && sess.UserID == userID {
		if err := s.Events.Publish(ctx, model.TopicSignedOut, model.SignedOutEvent{UserID: userID, DeviceID: sess.DeviceID}); err != nil {
			return false, err
		}
	}
	return revoked, nil
}

// RevokeAllSessions is sign out everywhere, suspension, ban and deletion (ACC-38, ACC-39).
func (s *Service) RevokeAllSessions(ctx context.Context, userID string) error {
	revoked, err := s.Store.RevokeAllSessions(ctx, userID, s.Clock.Now())
	if err != nil {
		return err
	}
	s.forget(ctx, revoked)
	return nil
}

func (s *Service) revoke(ctx context.Context, sessionID string) error {
	if err := s.Store.RevokeSession(ctx, sessionID, s.Clock.Now()); err != nil {
		return err
	}
	s.forget(ctx, []string{sessionID})
	return nil
}

// forget drops the cached session checks; entries expire within ActiveCacheTTL anyway.
func (s *Service) forget(ctx context.Context, sessionIDs []string) {
	if len(sessionIDs) == 0 {
		return
	}
	keys := make([]string, len(sessionIDs))
	for i, id := range sessionIDs {
		keys[i] = sessionCacheKey(id)
	}
	if err := s.Cache.Delete(ctx, keys...); err != nil {
		s.Log.WarnContext(ctx, "auth: session cache not cleared", "err", err)
	}
}

func toAuthUser(m *model.Member) port.AuthUser {
	u := port.AuthUser{ID: m.ID, Name: m.Name, Status: enum.MemberStatus(m.Status)}
	if !model.IsPhoneUserEmail(m.Email) {
		email := m.Email
		u.Email = &email
	}
	return u
}

// assertSignInAllowed is the status-table refusal (accounts.md "Member status").
func assertSignInAllowed(m *model.Member, now time.Time) error {
	switch {
	case m.Status == string(enum.MemberStatusBanned):
		return model.ErrAccountBanned
	case m.Status == string(enum.MemberStatusSuspended) && (m.SuspendedUntil == nil || m.SuspendedUntil.After(now)):
		var until any
		if m.SuspendedUntil != nil {
			until = m.SuspendedUntil.UTC()
		}
		return model.ErrAccountSuspended.WithExtra("until", until)
	case m.Status == string(enum.MemberStatusDeleted) || m.DeletedAt != nil:
		var purgeAt any
		if m.DeletedAt != nil {
			purgeAt = m.DeletedAt.Add(model.DeletionGraceDays * 24 * time.Hour).UTC()
		}
		return model.ErrAccountPendingDeletion.WithExtra("purgeAt", purgeAt)
	}
	return nil
}
