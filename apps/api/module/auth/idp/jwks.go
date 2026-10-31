// Package idp talks to the identity providers: Google id tokens, Apple and Facebook OIDC tokens
// (JWKS), the Facebook Graph API and the Sign in with Apple grant (code exchange, revoke).
package idp

import (
	"context"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const (
	// jwksCacheTTL is how long provider keys are kept before a refetch.
	jwksCacheTTL = 24 * time.Hour
	// jwksRefetchInterval bounds the refetches an unknown kid (or a stale set) triggers once keys
	// are held: at most one per minute per provider, so forged kids cannot hammer it (ACC-13).
	jwksRefetchInterval = time.Minute
)

var httpClient = &http.Client{Timeout: 8 * time.Second}

// jwks is a provider's RSA key set, fetched lazily and refreshed once a day or on an unknown kid,
// never more than once per jwksRefetchInterval while it holds keys.
type jwks struct {
	url string

	mu          sync.Mutex
	keys        map[string]*rsa.PublicKey
	fetchedAt   time.Time
	attemptedAt time.Time
}

func newJWKS(url string) *jwks { return &jwks{url: url} }

func (j *jwks) key(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	j.mu.Lock()
	defer j.mu.Unlock()
	k, known := j.keys[kid]
	if known && time.Since(j.fetchedAt) < jwksCacheTTL {
		return k, nil
	}
	if j.keys != nil && time.Since(j.attemptedAt) < jwksRefetchInterval {
		// Refetched within the minute: answer from the held set, stale or not.
		if known {
			return k, nil
		}
		return nil, fmt.Errorf("jwks: unknown kid %q", kid)
	}
	j.attemptedAt = time.Now()
	if err := j.fetch(ctx); err != nil {
		if known {
			return k, nil // the provider is down: keep serving the stale key
		}
		return nil, err
	}
	if k, ok := j.keys[kid]; ok {
		return k, nil
	}
	return nil, fmt.Errorf("jwks: unknown kid %q", kid)
}

func (j *jwks) fetch(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, j.url, nil)
	if err != nil {
		return err
	}
	res, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("jwks: %s answered %d", j.url, res.StatusCode)
	}
	var body struct {
		Keys []struct {
			Kid string `json:"kid"`
			Kty string `json:"kty"`
			N   string `json:"n"`
			E   string `json:"e"`
		} `json:"keys"`
	}
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		return err
	}
	keys := make(map[string]*rsa.PublicKey, len(body.Keys))
	for _, k := range body.Keys {
		if k.Kty != "RSA" {
			continue
		}
		n, err1 := base64.RawURLEncoding.DecodeString(k.N)
		e, err2 := base64.RawURLEncoding.DecodeString(k.E)
		if err := errors.Join(err1, err2); err != nil {
			continue
		}
		keys[k.Kid] = &rsa.PublicKey{N: new(big.Int).SetBytes(n), E: int(new(big.Int).SetBytes(e).Int64())}
	}
	j.keys, j.fetchedAt = keys, time.Now()
	return nil
}

// verify checks the RS256 signature, `iss`, `exp` and that `aud` is one of audiences.
func (j *jwks) verify(ctx context.Context, token, issuer string, audiences []string) (jwt.MapClaims, error) {
	claims := jwt.MapClaims{}
	_, err := jwt.ParseWithClaims(token, claims, func(t *jwt.Token) (any, error) {
		kid, _ := t.Header["kid"].(string)
		return j.key(ctx, kid)
	}, jwt.WithValidMethods([]string{"RS256"}), jwt.WithIssuer(issuer), jwt.WithExpirationRequired())
	if err != nil {
		return nil, err
	}
	aud, err := claims.GetAudience()
	if err != nil {
		return nil, err
	}
	for _, a := range aud {
		for _, want := range audiences {
			if a == want {
				return claims, nil
			}
		}
	}
	return nil, errors.New("jwks: audience not accepted")
}
