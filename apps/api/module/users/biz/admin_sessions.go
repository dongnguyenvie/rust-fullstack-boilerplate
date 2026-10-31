package biz

import (
	"context"
	"time"
)

// AdminSessionInfo is one active session (`sessions` section, user:read_private only).
type AdminSessionInfo struct {
	ID         string
	DeviceName *string
	Platform   string
	AppVersion *string
	IP         *string
	LastUsedAt time.Time
	CreatedAt  time.Time
}

// AdminSessions is the `sessions` section: the active sessions, empty without user:read_private.
type AdminSessions struct{ d Deps }

// NewAdminSessions returns the use case; the sessions are auth's, so it needs no storage.
func NewAdminSessions(d Deps) *AdminSessions { return &AdminSessions{d: d} }

// Run loads the section.
func (u *AdminSessions) Run(ctx context.Context, userID string, canSeePrivate bool) ([]AdminSessionInfo, error) {
	out := []AdminSessionInfo{}
	if !canSeePrivate {
		return out, nil
	}
	rows, err := u.d.Identities.ActiveSessions(ctx, userID, u.d.Clock.Now())
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out = append(out, AdminSessionInfo{
			ID: r.ID, DeviceName: r.DeviceName, Platform: r.Platform, AppVersion: r.AppVersion, IP: r.IP,
			LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt,
		})
	}
	return out, nil
}
