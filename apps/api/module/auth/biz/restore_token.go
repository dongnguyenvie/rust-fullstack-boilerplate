package biz

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"

	"api/common/apperror"
	"api/module/auth/model"
)

// A deleted account cannot sign in, so the sign-in that hits ACCOUNT_PENDING_DELETION hands out a
// short-lived, single-use token proving the caller just authenticated as that member; the users
// module's restoreAccount redeems it (ACC-62).

func restoreKey(token string) string     { return "account-restore:" + sha256Hex(token) }
func restoreBurnKey(token string) string { return "account-restore-burn:" + sha256Hex(token) }

func (s *Service) issueRestoreToken(ctx context.Context, userID string) (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	if err := s.Cache.Set(ctx, restoreKey(token), []byte(userID), model.RestoreTokenTTL); err != nil {
		return "", err
	}
	return token, nil
}

// RedeemRestoreToken returns the member id and burns the token; false when unknown or expired.
func (s *Service) RedeemRestoreToken(ctx context.Context, token string) (string, bool, error) {
	raw, ok, err := s.Cache.Get(ctx, restoreKey(token))
	if err != nil || !ok {
		return "", false, err
	}
	n, err := s.Cache.Incr(ctx, restoreBurnKey(token), model.RestoreTokenTTL)
	if err != nil {
		return "", false, err
	}
	if n != 1 {
		return "", false, nil
	}
	if err := s.Cache.Delete(ctx, restoreKey(token)); err != nil {
		return "", false, err
	}
	return string(raw), true, nil
}

func asAppError(err error) *apperror.Error {
	var e *apperror.Error
	if errors.As(err, &e) {
		return e
	}
	return apperror.Internal(err)
}
