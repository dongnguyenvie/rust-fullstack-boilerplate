// Package jwt is the RS256 JWT token provider (golang-jwt v5), keys from JWT_PRIVATE_KEY /
// JWT_PUBLIC_KEY (base64 of the PEM).
package jwt

import (
	"crypto/rsa"
	"encoding/base64"
	"errors"
	"fmt"
	"time"

	gojwt "github.com/golang-jwt/jwt/v5"

	"api/common/ids"
	"api/component/tokenprovider"
)

const issuer = "api"

// Provider signs with an RSA private key and verifies with its public key.
type Provider struct {
	private *rsa.PrivateKey
	public  *rsa.PublicKey
}

var _ tokenprovider.Provider = (*Provider)(nil)

type claims struct {
	SessionID string `json:"sid,omitempty"`
	gojwt.RegisteredClaims
}

// New parses the base64 PEM keys. An empty private key gives a verify-only provider.
func New(privateB64, publicB64 string) (*Provider, error) {
	p := &Provider{}
	if publicB64 == "" {
		return nil, errors.New("jwt: JWT_PUBLIC_KEY is empty")
	}
	pub, err := base64.StdEncoding.DecodeString(publicB64)
	if err != nil {
		return nil, fmt.Errorf("jwt: public key: %w", err)
	}
	if p.public, err = gojwt.ParseRSAPublicKeyFromPEM(pub); err != nil {
		return nil, fmt.Errorf("jwt: public key: %w", err)
	}
	if privateB64 != "" {
		priv, err := base64.StdEncoding.DecodeString(privateB64)
		if err != nil {
			return nil, fmt.Errorf("jwt: private key: %w", err)
		}
		if p.private, err = gojwt.ParseRSAPrivateKeyFromPEM(priv); err != nil {
			return nil, fmt.Errorf("jwt: private key: %w", err)
		}
	}
	return p, nil
}

// Issue implements tokenprovider.Provider.
func (p *Provider) Issue(c tokenprovider.Claims, ttl time.Duration) (tokenprovider.Token, error) {
	if p.private == nil {
		return tokenprovider.Token{}, errors.New("jwt: no private key")
	}
	now := time.Now().UTC()
	if c.ID == "" {
		c.ID = ids.New()
	}
	exp := now.Add(ttl)
	tok := gojwt.NewWithClaims(gojwt.SigningMethodRS256, claims{
		SessionID: c.SessionID,
		RegisteredClaims: gojwt.RegisteredClaims{
			Issuer:    issuer,
			Subject:   c.Subject,
			Audience:  gojwt.ClaimStrings{c.Audience},
			ID:        c.ID,
			IssuedAt:  gojwt.NewNumericDate(now),
			ExpiresAt: gojwt.NewNumericDate(exp),
		},
	})
	signed, err := tok.SignedString(p.private)
	if err != nil {
		return tokenprovider.Token{}, fmt.Errorf("jwt: sign: %w", err)
	}
	return tokenprovider.Token{Value: signed, ExpiresAt: exp}, nil
}

// Parse implements tokenprovider.Provider.
func (p *Provider) Parse(token, audience string) (tokenprovider.Claims, error) {
	var c claims
	_, err := gojwt.ParseWithClaims(token, &c, func(*gojwt.Token) (any, error) { return p.public, nil },
		gojwt.WithValidMethods([]string{gojwt.SigningMethodRS256.Alg()}),
		gojwt.WithAudience(audience),
		gojwt.WithIssuer(issuer),
		gojwt.WithExpirationRequired(),
	)
	switch {
	case errors.Is(err, gojwt.ErrTokenExpired):
		return tokenprovider.Claims{}, tokenprovider.ErrExpired
	case err != nil:
		return tokenprovider.Claims{}, tokenprovider.ErrInvalid
	}
	out := tokenprovider.Claims{Subject: c.Subject, SessionID: c.SessionID, Audience: audience, ID: c.ID}
	if c.IssuedAt != nil {
		out.IssuedAt = c.IssuedAt.Time
	}
	if c.ExpiresAt != nil {
		out.ExpiresAt = c.ExpiresAt.Time
	}
	return out, nil
}
