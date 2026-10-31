package biz

import (
	"context"
	"time"

	"api/module/auth/model"
	"api/module/auth/port"
)

// UsersReadsStore is what the users reads need from storage.
type UsersReadsStore interface {
	UsersListIdentities(ctx context.Context, userID string) ([]model.Identity, error)
	UsersFindIdentityBySubject(ctx context.Context, provider, subject string) (*model.Identity, error)
	UsersCreateIdentity(ctx context.Context, i model.Identity) error
	UsersLockIdentities(ctx context.Context, userID string) error
	UsersDeleteIdentity(ctx context.Context, id string) error
	UsersSetEmailIdentity(ctx context.Context, userID, email string, now time.Time) (string, error)
	UsersSetPhoneIdentity(ctx context.Context, userID, phone string, now time.Time) (string, error)
	UsersEmailTaken(ctx context.Context, userID, email string) (bool, error)
	UsersPhoneTaken(ctx context.Context, userID, phone string) (bool, error)
	UsersAppleGrantOf(ctx context.Context, userID string) (string, string, bool, error)
	UsersIdentityChangesSince(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error)
	UsersUserIDsBySubject(ctx context.Context, subject string) ([]string, error)
	UsersActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error)
	UsersConsents(ctx context.Context, userID string) ([]model.Consent, error)
	UsersPurgeMember(ctx context.Context, userID string) error
	UsersActiveUsersByPlatform(ctx context.Context, since time.Time, exclude []string) ([]port.PlatformUsers, error)
	UsersFirstPlatforms(ctx context.Context, userIDs []string) (map[string]string, error)
}

// UsersReads answers the users module's reads and writes of the identities, sessions and consents tables.
type UsersReads struct{ store UsersReadsStore }

var _ port.UsersReads = (*UsersReads)(nil)

// NewUsersReads returns the reads.
func NewUsersReads(store UsersReadsStore) *UsersReads { return &UsersReads{store: store} }

func userIdentity(i model.Identity) port.UserIdentity {
	return port.UserIdentity{
		ID: i.ID, UserID: i.UserID, Provider: i.Provider, ProviderUserID: i.ProviderUserID, Email: i.Email,
		EmailVerified: i.EmailVerified, RefreshTokenEnc: i.RefreshTokenEnc, ClientID: i.ClientID,
		CreatedAt: i.CreatedAt, UpdatedAt: i.UpdatedAt,
	}
}

// Identities implements port.UsersReads.
func (u *UsersReads) Identities(ctx context.Context, userID string) ([]port.UserIdentity, error) {
	rows, err := u.store.UsersListIdentities(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]port.UserIdentity, len(rows))
	for i, r := range rows {
		out[i] = userIdentity(r)
	}
	return out, nil
}

// IdentityBySubject implements port.UsersReads.
func (u *UsersReads) IdentityBySubject(ctx context.Context, provider, subject string) (*port.UserIdentity, error) {
	row, err := u.store.UsersFindIdentityBySubject(ctx, provider, subject)
	if err != nil || row == nil {
		return nil, err
	}
	out := userIdentity(*row)
	return &out, nil
}

// CreateIdentity implements port.UsersReads.
func (u *UsersReads) CreateIdentity(ctx context.Context, i port.UserIdentity) error {
	return u.store.UsersCreateIdentity(ctx, model.Identity{
		ID: i.ID, UserID: i.UserID, Provider: i.Provider, ProviderUserID: i.ProviderUserID, Email: i.Email,
		EmailVerified: i.EmailVerified, RefreshTokenEnc: i.RefreshTokenEnc, ClientID: i.ClientID,
		CreatedAt: i.CreatedAt, UpdatedAt: i.UpdatedAt,
	})
}

// LockIdentities implements port.UsersReads.
func (u *UsersReads) LockIdentities(ctx context.Context, userID string) error {
	return u.store.UsersLockIdentities(ctx, userID)
}

// DeleteIdentity implements port.UsersReads.
func (u *UsersReads) DeleteIdentity(ctx context.Context, id string) error {
	return u.store.UsersDeleteIdentity(ctx, id)
}

// SetEmailIdentity implements port.UsersReads.
func (u *UsersReads) SetEmailIdentity(ctx context.Context, userID, email string, now time.Time) (string, error) {
	return u.store.UsersSetEmailIdentity(ctx, userID, email, now)
}

// SetPhoneIdentity implements port.UsersReads.
func (u *UsersReads) SetPhoneIdentity(ctx context.Context, userID, phone string, now time.Time) (string, error) {
	return u.store.UsersSetPhoneIdentity(ctx, userID, phone, now)
}

// EmailTaken implements port.UsersReads.
func (u *UsersReads) EmailTaken(ctx context.Context, userID, email string) (bool, error) {
	return u.store.UsersEmailTaken(ctx, userID, email)
}

// PhoneTaken implements port.UsersReads.
func (u *UsersReads) PhoneTaken(ctx context.Context, userID, phone string) (bool, error) {
	return u.store.UsersPhoneTaken(ctx, userID, phone)
}

// AppleGrantOf implements port.UsersReads.
func (u *UsersReads) AppleGrantOf(ctx context.Context, userID string) (string, string, bool, error) {
	return u.store.UsersAppleGrantOf(ctx, userID)
}

// IdentityChangesSince implements port.UsersReads.
func (u *UsersReads) IdentityChangesSince(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error) {
	return u.store.UsersIdentityChangesSince(ctx, since, limit)
}

// UserIDsBySubject implements port.UsersReads.
func (u *UsersReads) UserIDsBySubject(ctx context.Context, subject string) ([]string, error) {
	return u.store.UsersUserIDsBySubject(ctx, subject)
}

// ActiveSessions implements port.UsersReads.
func (u *UsersReads) ActiveSessions(ctx context.Context, userID string, now time.Time) ([]port.UserSession, error) {
	rows, err := u.store.UsersActiveSessions(ctx, userID, now)
	if err != nil {
		return nil, err
	}
	out := make([]port.UserSession, len(rows))
	for i, r := range rows {
		out[i] = port.UserSession{
			ID: r.ID, DeviceName: r.DeviceName, Platform: r.Platform, AppVersion: r.AppVersion, IP: r.IP,
			LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt,
		}
	}
	return out, nil
}

// Consents implements port.UsersReads.
func (u *UsersReads) Consents(ctx context.Context, userID string) ([]port.UserConsent, error) {
	rows, err := u.store.UsersConsents(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]port.UserConsent, len(rows))
	for i, r := range rows {
		out[i] = port.UserConsent{
			Document: r.Document, Version: r.Version, AcceptedAt: r.AcceptedAt, Platform: r.Platform, AppVersion: r.AppVersion,
		}
	}
	return out, nil
}

// PurgeMember implements port.UsersReads.
func (u *UsersReads) PurgeMember(ctx context.Context, userID string) error {
	return u.store.UsersPurgeMember(ctx, userID)
}

// ActiveUsersByPlatform implements port.UsersReads.
func (u *UsersReads) ActiveUsersByPlatform(ctx context.Context, since time.Time, exclude []string) ([]port.PlatformUsers, error) {
	return u.store.UsersActiveUsersByPlatform(ctx, since, exclude)
}

// FirstPlatforms implements port.UsersReads.
func (u *UsersReads) FirstPlatforms(ctx context.Context, userIDs []string) (map[string]string, error) {
	return u.store.UsersFirstPlatforms(ctx, userIDs)
}
