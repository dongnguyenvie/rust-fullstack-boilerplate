// Package tokenprovider issues and verifies signed access tokens. Member and admin tokens differ
// by audience. Implementations live in sub-packages (jwt/).
package tokenprovider

import (
	"errors"
	"time"
)

// Audiences of the two token families.
const (
	AudienceMember = "member"
	AudienceAdmin  = "admin"
)

// Errors of Parse.
var (
	ErrInvalid = errors.New("token: invalid")
	ErrExpired = errors.New("token: expired")
)

// Claims are the fields of an access token.
type Claims struct {
	// Subject is the user id or the admin id.
	Subject   string
	SessionID string
	Audience  string
	// ID is the token id (jti).
	ID        string
	IssuedAt  time.Time
	ExpiresAt time.Time
}

// Token is a signed token and its expiry.
type Token struct {
	Value     string
	ExpiresAt time.Time
}

// Provider signs and verifies tokens.
type Provider interface {
	Issue(c Claims, ttl time.Duration) (Token, error)
	// Parse verifies the signature, the expiry and that the audience is audience.
	Parse(token, audience string) (Claims, error)
}
