package biz

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"regexp"
	"strings"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/totp"

	"api/common/reqctx"
	"api/common/validate"
	"api/component/crypto"
	"api/module/admin/model"
)

var digits6 = regexp.MustCompile(`^\d{6}$`)

// newSecret makes an authenticator secret (RFC 6238, SHA-1, 6 digits, 30 s: ACC-82) and its
// otpauth URI.
func newSecret(email string) (secret, uri string, err error) {
	key, err := totp.Generate(totp.GenerateOpts{
		Issuer:      model.TotpIssuer,
		AccountName: email,
		Period:      30,
		SecretSize:  10,
		Digits:      otp.DigitsSix,
		Algorithm:   otp.AlgorithmSHA1,
	})
	if err != nil {
		return "", "", err
	}
	return key.Secret(), key.URL(), nil
}

// verifyCode checks a code with a ±1 step tolerance.
func verifyCode(secret, code string, now time.Time) bool {
	code = strings.TrimSpace(code)
	if !digits6.MatchString(code) {
		return false
	}
	ok, err := totp.ValidateCustom(code, secret, now, totp.ValidateOpts{
		Period: 30, Skew: 1, Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1,
	})
	return err == nil && ok
}

func randomToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// newRecoveryCode is `xxxxx-xxxxx` (hex).
func newRecoveryCode() (string, error) {
	b := make([]byte, 5)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	raw := hex.EncodeToString(b)
	return raw[:5] + "-" + raw[5:], nil
}

func recoveryHash(code string) string {
	norm := strings.ToLower(strings.NewReplacer("-", "", " ", "", "\t", "", "\n", "").Replace(code))
	return crypto.SHA256Hex([]byte(norm))
}

func refreshHash(token string) string { return crypto.SHA256Hex([]byte(token)) }

func clientOf(ctx context.Context) (ip, ua string) {
	c := reqctx.ClientFrom(ctx)
	return c.IP, c.UserAgent
}

func ptr[T comparable](v T) *T {
	var zero T
	if v == zero {
		return nil
	}
	return &v
}

func normalizeEmail(s string) string { return validate.NormalizeEmail(s) }
