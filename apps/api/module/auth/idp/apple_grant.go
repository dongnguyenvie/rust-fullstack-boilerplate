package idp

import (
	"context"
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"api/component/crypto"
)

// clientSecretTTL: Apple accepts client secrets valid up to 6 months; ours live 5 minutes.
const clientSecretTTL = 5 * time.Minute

// AppleGrants exchanges the sign-in authorization code for a refresh token, stored encrypted on
// the Apple identity, and revokes it when the account is deleted (ACC-17, ACC-63). Without
// APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (base64 of the .p8) both calls are skipped.
type AppleGrants struct {
	TeamID     string
	KeyID      string
	PrivateKey string
	Cipher     crypto.Cipher
	Log        *slog.Logger
}

func (a *AppleGrants) configured() bool {
	return a.TeamID != "" && a.KeyID != "" && a.PrivateKey != ""
}

// Exchange returns the encrypted refresh token, or "" when Apple refused or the key is missing.
func (a *AppleGrants) Exchange(ctx context.Context, authorizationCode, clientID string) string {
	if !a.configured() {
		return ""
	}
	secret, err := a.clientSecret(clientID)
	if err != nil {
		a.Log.WarnContext(ctx, "apple_code_exchange_failed", "err", err)
		return ""
	}
	form := url.Values{
		"client_id": {clientID}, "client_secret": {secret}, "code": {authorizationCode},
		"grant_type": {"authorization_code"},
	}
	res, err := post(ctx, appleIssuer+"/auth/token", form)
	if err != nil {
		a.Log.WarnContext(ctx, "apple_code_exchange_failed", "err", err)
		return ""
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		a.Log.WarnContext(ctx, "apple_code_exchange_failed", "status", res.StatusCode)
		return ""
	}
	var body struct {
		RefreshToken string `json:"refresh_token"`
	}
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil || body.RefreshToken == "" {
		return ""
	}
	enc, err := a.Cipher.Encrypt(body.RefreshToken)
	if err != nil {
		a.Log.WarnContext(ctx, "apple_code_exchange_failed", "err", err)
		return ""
	}
	return enc
}

// Revoke gives the grant back to Apple; an error makes the caller's job retry.
func (a *AppleGrants) Revoke(ctx context.Context, refreshTokenEnc, clientID string) error {
	if !a.configured() {
		return nil
	}
	token, err := a.Cipher.Decrypt(refreshTokenEnc)
	if err != nil {
		return err
	}
	secret, err := a.clientSecret(clientID)
	if err != nil {
		return err
	}
	res, err := post(ctx, appleIssuer+"/auth/revoke", url.Values{
		"client_id": {clientID}, "client_secret": {secret}, "token": {token}, "token_type_hint": {"refresh_token"},
	})
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("apple revoke failed with status %d", res.StatusCode)
	}
	return nil
}

func (a *AppleGrants) clientSecret(clientID string) (string, error) {
	key, err := parseP8(a.PrivateKey)
	if err != nil {
		return "", err
	}
	now := time.Now()
	t := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.RegisteredClaims{
		Issuer: a.TeamID, IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(clientSecretTTL)),
		Audience: jwt.ClaimStrings{appleIssuer}, Subject: clientID,
	})
	t.Header["kid"] = a.KeyID
	return t.SignedString(key)
}

// parseP8 reads APPLE_PRIVATE_KEY: the PEM of the .p8, base64-encoded (a raw PEM is accepted too).
func parseP8(raw string) (*ecdsa.PrivateKey, error) {
	text := raw
	if !strings.Contains(raw, "BEGIN") {
		decoded, err := base64.StdEncoding.DecodeString(strings.TrimSpace(raw))
		if err != nil {
			return nil, fmt.Errorf("APPLE_PRIVATE_KEY: %w", err)
		}
		text = string(decoded)
	}
	block, _ := pem.Decode([]byte(text))
	if block == nil {
		return nil, errors.New("APPLE_PRIVATE_KEY: no PEM block")
	}
	k, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, err
	}
	ec, ok := k.(*ecdsa.PrivateKey)
	if !ok {
		return nil, errors.New("APPLE_PRIVATE_KEY: not an EC key")
	}
	return ec, nil
}

func post(ctx context.Context, endpoint string, form url.Values) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	return httpClient.Do(req)
}
