package biz

import (
	"context"

	"api/module/auth/model"
)

// RedeemRestoreToken burns the restore token of a deleted account's sign-in (ACC-62).
type RedeemRestoreToken struct{ d Deps }

// NewRedeemRestoreToken returns the use case.
func NewRedeemRestoreToken(d Deps) *RedeemRestoreToken { return &RedeemRestoreToken{d: d} }

// Run returns the member id and burns the token; false when unknown or expired.
func (u *RedeemRestoreToken) Run(ctx context.Context, token string) (string, bool, error) {
	raw, ok, err := u.d.Cache.Get(ctx, restoreKey(token))
	if err != nil || !ok {
		return "", false, err
	}
	n, err := u.d.Cache.Incr(ctx, restoreBurnKey(token), model.RestoreTokenTTL)
	if err != nil {
		return "", false, err
	}
	if n != 1 {
		return "", false, nil
	}
	if err := u.d.Cache.Delete(ctx, restoreKey(token)); err != nil {
		return "", false, err
	}
	return string(raw), true, nil
}
