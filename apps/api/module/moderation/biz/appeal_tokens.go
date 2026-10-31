package biz

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"

	"api/internal/enum"
	"api/module/moderation/model"
)

// appealClaim is what an appeal token stands for (MOD-81).
type appealClaim struct {
	UserID   string
	ActionID string
}

func tokenKey(token string) string {
	sum := sha256.Sum256([]byte(token))
	return "sanction-appeal:" + hex.EncodeToString(sum[:])
}

// issueToken stores the claim under the SHA-256 of a random token; nil when the cache is down
// (no form this time, signing in again retries).
func issueToken(ctx context.Context, d Deps, c appealClaim) *string {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return nil
	}
	token := base64.RawURLEncoding.EncodeToString(buf)
	raw, _ := json.Marshal(c)
	if err := d.Cache.Set(ctx, tokenKey(token), raw, model.AppealTokenTTL); err != nil {
		d.Log.WarnContext(ctx, "moderation: storing an appeal token failed", "err", err)
		return nil
	}
	return &token
}

// redeemToken returns the claim of a token and burns it; nil for an unknown token.
func redeemToken(ctx context.Context, d Deps, token string) (*appealClaim, error) {
	raw, ok, err := d.Cache.Get(ctx, tokenKey(token))
	if err != nil || !ok {
		return nil, err
	}
	if err := d.Cache.Delete(ctx, tokenKey(token)); err != nil {
		return nil, err
	}
	var c appealClaim
	if json.Unmarshal(raw, &c) != nil {
		return nil, nil
	}
	return &c, nil
}

var sanctionStatus = map[enum.ModerationActionType]enum.MemberStatus{
	enum.ModerationActionTypeBan:     enum.MemberStatusBanned,
	enum.ModerationActionTypeSuspend: enum.MemberStatusSuspended,
}

// stillApplies reports the member still under this kind of sanction (a suspension that ran out
// no longer is).
func stillApplies(ctx context.Context, d Deps, userID string, typ enum.ModerationActionType) (bool, error) {
	want, ok := sanctionStatus[typ]
	if !ok {
		return false, nil
	}
	states, err := d.Accounts.States(ctx, []string{userID})
	if err != nil {
		return false, err
	}
	st := states[userID]
	if !st.Exists || st.Status != want {
		return false, nil
	}
	return want != enum.MemberStatusSuspended || st.SuspendedUntil == nil || st.SuspendedUntil.After(d.Clock.Now()), nil
}

// unappealable is a ban that cannot be appealed in the app (MOD-80, MOD-18).
func unappealable(a model.Action) bool {
	return a.Type == enum.ModerationActionTypeBan && a.Reason == model.UnappealableReason
}
