package port

import (
	"context"
	"errors"
	"time"
)

// ErrIdentityConflict is returned when an identity create or update hits a unique violation (the
// provider subject or the member's provider is taken).
var ErrIdentityConflict = errors.New("auth: identity unique violation")

// UserIdentity is one sign-in method of a member as users reads it.
type UserIdentity struct {
	ID              string
	UserID          string
	Provider        string
	ProviderUserID  string
	Email           *string
	EmailVerified   bool
	RefreshTokenEnc *string
	ClientID        *string
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// UserSession is one active device session.
type UserSession struct {
	ID         string
	DeviceName *string
	Platform   string
	AppVersion *string
	IP         *string
	LastUsedAt time.Time
	CreatedAt  time.Time
}

// UserConsent is one accepted legal document version.
type UserConsent struct {
	Document   string
	Version    string
	AcceptedAt time.Time
	Platform   *string
	AppVersion *string
}

// IdentityStamp is the last identity change of one member.
type IdentityStamp struct {
	UserID    string
	ChangedAt time.Time
}

// PlatformUsers is a count of distinct members on one platform.
type PlatformUsers struct {
	Platform string
	Users    int64
}

// UsersReads is what the users module reads and writes of the identities, sessions and consents
// tables auth owns. Calls join the transaction ctx carries.
type UsersReads interface {
	// Identities lists the identities of a member, oldest first.
	Identities(ctx context.Context, userID string) ([]UserIdentity, error)
	// IdentityBySubject finds an identity by provider and subject; nil when none.
	IdentityBySubject(ctx context.Context, provider, subject string) (*UserIdentity, error)
	// CreateIdentity adds an identity; ErrIdentityConflict on a unique violation.
	CreateIdentity(ctx context.Context, i UserIdentity) error
	// LockIdentities serialises identity changes of one member until the transaction ends.
	LockIdentities(ctx context.Context, userID string) error
	// DeleteIdentity removes one identity.
	DeleteIdentity(ctx context.Context, id string) error
	// SetEmailIdentity upserts the EMAIL identity and returns the previous identity email ("" if none).
	SetEmailIdentity(ctx context.Context, userID, email string, now time.Time) (previous string, err error)
	// SetPhoneIdentity upserts the PHONE identity and returns the previous number ("" if none).
	SetPhoneIdentity(ctx context.Context, userID, phone string, now time.Time) (previous string, err error)
	// EmailTaken reports another member's identity holding the address.
	EmailTaken(ctx context.Context, userID, email string) (bool, error)
	// PhoneTaken reports another member's identity holding the number.
	PhoneTaken(ctx context.Context, userID, phone string) (bool, error)
	// AppleGrantOf returns the stored Apple refresh token and client id of a member.
	AppleGrantOf(ctx context.Context, userID string) (refreshTokenEnc, clientID string, ok bool, err error)
	// IdentityChangesSince lists members whose identities changed after since, oldest first.
	IdentityChangesSince(ctx context.Context, since time.Time, limit int) ([]IdentityStamp, error)
	// UserIDsBySubject lists the members holding a provider subject.
	UserIDsBySubject(ctx context.Context, subject string) ([]string, error)
	// ActiveSessions lists the live sessions of a member, most recently used first.
	ActiveSessions(ctx context.Context, userID string, now time.Time) ([]UserSession, error)
	// Consents lists the accepted documents of a member, oldest first.
	Consents(ctx context.Context, userID string) ([]UserConsent, error)
	// PurgeMember deletes the sessions, identities and consents rows of a member.
	PurgeMember(ctx context.Context, userID string) error
	// ActiveUsersByPlatform counts distinct members with a session used since, per platform, skipping exclude.
	ActiveUsersByPlatform(ctx context.Context, since time.Time, exclude []string) ([]PlatformUsers, error)
	// FirstPlatforms gives the platform of each member's earliest session; members without one are absent.
	FirstPlatforms(ctx context.Context, userIDs []string) (map[string]string, error)
}
