package biz

import (
	"context"
	"crypto/rand"
	"encoding/base64"

	"api/module/auth/model"
)

// A deleted account cannot sign in, so the sign-in that hits ACCOUNT_PENDING_DELETION hands out a
// short-lived, single-use token proving the caller just authenticated as that member; the users
// module's restoreAccount redeems it (ACC-62).

func restoreKey(token string) string     { return "account-restore:" + sha256Hex(token) }
func restoreBurnKey(token string) string { return "account-restore-burn:" + sha256Hex(token) }

func issueRestoreToken(ctx context.Context, d Deps, userID string) (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	if err := d.Cache.Set(ctx, restoreKey(token), []byte(userID), model.RestoreTokenTTL); err != nil {
		return "", err
	}
	return token, nil
}
