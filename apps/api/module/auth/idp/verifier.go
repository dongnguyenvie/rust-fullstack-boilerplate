package idp

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"google.golang.org/api/idtoken"

	"api/module/auth/port"
)

const (
	appleIssuer    = "https://appleid.apple.com"
	facebookIssuer = "https://www.facebook.com"
	graphURL       = "https://graph.facebook.com"
)

// Verifier implements the auth biz IdentityVerifier.
type Verifier struct {
	apple    *jwks
	facebook *jwks
}

// NewVerifier returns a verifier; provider keys are fetched on first use.
func NewVerifier() *Verifier {
	return &Verifier{
		apple:    newJWKS(appleIssuer + "/auth/keys"),
		facebook: newJWKS(facebookIssuer + "/.well-known/oauth/openid/jwks/"),
	}
}

func lowerEmail(v any) *string {
	s, ok := v.(string)
	if !ok || strings.TrimSpace(s) == "" {
		return nil
	}
	s = strings.ToLower(strings.TrimSpace(s))
	return &s
}

func str(v any) *string {
	s, ok := v.(string)
	if !ok {
		return nil
	}
	return &s
}

// Google checks a Google id token for one of the client ids.
func (v *Verifier) Google(ctx context.Context, idToken string, audiences []string) (port.VerifiedIdentity, error) {
	// An empty audience skips idtoken's own check; the accepted client ids are checked below.
	p, err := idtoken.Validate(ctx, idToken, "")
	if err != nil {
		return port.VerifiedIdentity{}, err
	}
	if !slices.Contains(audiences, p.Audience) || p.Subject == "" {
		return port.VerifiedIdentity{}, errors.New("google: audience or subject")
	}
	verified, _ := p.Claims["email_verified"].(bool)
	return port.VerifiedIdentity{
		Subject: p.Subject, Email: lowerEmail(p.Claims["email"]), EmailVerified: verified, Name: str(p.Claims["name"]),
	}, nil
}

// Apple checks an Apple identity token; its nonce is the SHA-256 of rawNonce.
func (v *Verifier) Apple(ctx context.Context, identityToken, rawNonce string, audiences []string) (port.VerifiedIdentity, error) {
	claims, err := v.apple.verify(ctx, identityToken, appleIssuer, audiences)
	if err != nil {
		return port.VerifiedIdentity{}, err
	}
	sum := sha256.Sum256([]byte(rawNonce))
	sub, _ := claims["sub"].(string)
	if nonce, _ := claims["nonce"].(string); sub == "" || nonce != hex.EncodeToString(sum[:]) {
		return port.VerifiedIdentity{}, errors.New("apple: bad nonce")
	}
	aud, _ := claims.GetAudience()
	out := port.VerifiedIdentity{Subject: sub, Email: lowerEmail(claims["email"])}
	// Apple sends the flag as a boolean or the string "true".
	out.EmailVerified = claims["email_verified"] == true || claims["email_verified"] == "true"
	if len(aud) > 0 {
		out.Audience = aud[0]
	}
	return out, nil
}

// FacebookLimited checks an iOS Limited Login OIDC token (ACC-172).
func (v *Verifier) FacebookLimited(ctx context.Context, token, appID, nonce string) (port.VerifiedIdentity, error) {
	claims, err := v.facebook.verify(ctx, token, facebookIssuer, []string{appID})
	if err != nil {
		return port.VerifiedIdentity{}, err
	}
	sub, _ := claims["sub"].(string)
	if got, _ := claims["nonce"].(string); sub == "" || got != nonce {
		return port.VerifiedIdentity{}, errors.New("facebook: bad nonce")
	}
	// ACC-174: Facebook does not guarantee the member proved the email, so it is never verified and
	// never links to an existing account.
	return port.VerifiedIdentity{Subject: sub, Email: lowerEmail(claims["email"]), Name: str(claims["given_name"])}, nil
}

// FacebookAccessToken checks a Graph access token with debug_token, then reads /me (ACC-171).
func (v *Verifier) FacebookAccessToken(ctx context.Context, token, appID, appSecret string) (port.VerifiedIdentity, error) {
	var debug struct {
		Data struct {
			IsValid   bool   `json:"is_valid"`
			AppID     string `json:"app_id"`
			UserID    string `json:"user_id"`
			ExpiresAt int64  `json:"expires_at"`
		} `json:"data"`
	}
	if err := graph(ctx, "/debug_token", url.Values{"input_token": {token}, "access_token": {appID + "|" + appSecret}}, &debug); err != nil {
		return port.VerifiedIdentity{}, err
	}
	d := debug.Data
	if !d.IsValid || d.AppID != appID || d.UserID == "" {
		return port.VerifiedIdentity{}, errors.New("facebook: invalid token")
	}
	if d.ExpiresAt != 0 && d.ExpiresAt <= time.Now().Unix() {
		return port.VerifiedIdentity{}, errors.New("facebook: expired")
	}
	var me struct {
		ID        string `json:"id"`
		Email     string `json:"email"`
		FirstName string `json:"first_name"`
	}
	if err := graph(ctx, "/me", url.Values{"fields": {"id,email,first_name"}, "access_token": {token}}, &me); err != nil {
		return port.VerifiedIdentity{}, err
	}
	if me.ID != d.UserID {
		return port.VerifiedIdentity{}, errors.New("facebook: subject mismatch")
	}
	// ACC-174: an unverified email, as in FacebookLimited.
	out := port.VerifiedIdentity{Subject: me.ID, Email: lowerEmail(me.Email)}
	if me.FirstName != "" {
		out.Name = &me.FirstName
	}
	return out, nil
}

func graph(ctx context.Context, path string, params url.Values, dst any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, graphURL+path+"?"+params.Encode(), nil)
	if err != nil {
		return err
	}
	res, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("graph %d", res.StatusCode)
	}
	return json.NewDecoder(res.Body).Decode(dst)
}
