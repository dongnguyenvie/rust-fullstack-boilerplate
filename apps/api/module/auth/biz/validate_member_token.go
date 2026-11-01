package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/tokenprovider"
	"api/module/auth/model"
)

// ValidateMemberTokenStore answers the per-request checks of a member token.
type ValidateMemberTokenStore interface {
	// FindLiveSession returns the session when it is not revoked nor expired, or nil.
	FindLiveSession(ctx context.Context, id string, now time.Time) (*model.Session, error)
}

type cachedSession struct {
	UserID string `json:"userId"`
	Status string `json:"status"`
}

// ValidateMemberToken implements middleware.MemberValidator: a member access token whose session
// is live (ACC-30, ACC-36) and whose member is not deleted, suspended or banned. The lookup is
// cached ActiveCacheTTL with the status, so a cached refused status is refused too; revocation and
// deletion drop the entry.
type ValidateMemberToken struct {
	store ValidateMemberTokenStore
	d     Deps
}

// NewValidateMemberToken returns the use case.
func NewValidateMemberToken(store ValidateMemberTokenStore, d Deps) *ValidateMemberToken {
	return &ValidateMemberToken{store: store, d: d}
}

// ValidateMemberToken implements middleware.MemberValidator.
func (u *ValidateMemberToken) ValidateMemberToken(ctx context.Context, token string) (reqctx.Member, error) {
	claims, err := u.d.Tokens.Parse(token, tokenprovider.AudienceMember)
	if err != nil || claims.Subject == "" || claims.SessionID == "" {
		return reqctx.Member{}, apperror.Unauthenticated("invalid or expired access token")
	}
	key := sessionCacheKey(claims.SessionID)
	if raw, ok, err := u.d.Cache.Get(ctx, key); err == nil && ok {
		var c cachedSession
		if json.Unmarshal(raw, &c) == nil && c.UserID == claims.Subject {
			if memberRefused(c.Status) {
				return reqctx.Member{}, apperror.Unauthenticated("session ended")
			}
			u.touchLastActive(ctx, c.UserID)
			return reqctx.Member{UserID: c.UserID, SessionID: claims.SessionID, Status: c.Status}, nil
		}
	}
	sess, err := u.store.FindLiveSession(ctx, claims.SessionID, u.d.Clock.Now())
	if err != nil {
		return reqctx.Member{}, err
	}
	if sess == nil || sess.UserID != claims.Subject {
		return reqctx.Member{}, apperror.Unauthenticated("session ended")
	}
	member, err := u.d.Members.Find(ctx, claims.Subject)
	if err != nil {
		return reqctx.Member{}, err
	}
	if member == nil || memberRefused(member.Status) {
		return reqctx.Member{}, apperror.Unauthenticated("session ended")
	}
	if raw, err := json.Marshal(cachedSession{UserID: member.ID, Status: member.Status}); err == nil {
		if err := u.d.Cache.Set(ctx, key, raw, model.ActiveCacheTTL); err != nil {
			u.d.Log.WarnContext(ctx, "auth: session check not cached", "err", err)
		}
	}
	u.touchLastActive(ctx, member.ID)
	return reqctx.Member{UserID: member.ID, SessionID: claims.SessionID, Status: member.Status}, nil
}

// touchLastActive stamps users.last_active_at at most once per LastActiveThrottle per member
// (admin.md DAU / WAU / MAU), in the request path: the first request of a throttle window claims it in the cache and
// runs one UPDATE guarded by the same window in SQL, so replicas without a shared cache still
// write at most once per window (ENG-575). It never fails the request: a cache error skips the
// stamp, a failed UPDATE releases the claim so the next request retries.
func (u *ValidateMemberToken) touchLastActive(ctx context.Context, userID string) {
	key := "last-active:" + userID
	n, err := u.d.Cache.Incr(ctx, key, model.LastActiveThrottle)
	if err != nil || n != 1 {
		return // claimed already in this window, or the cache is down: skip the stamp
	}
	if err := u.d.Members.TouchLastActive(ctx, userID, u.d.Clock.Now(), model.LastActiveThrottle); err != nil {
		u.d.Log.WarnContext(ctx, "auth: last active not stored", "userId", userID, "err", err)
		if err := u.d.Cache.Delete(ctx, key); err != nil {
			u.d.Log.WarnContext(ctx, "auth: last active claim not released", "userId", userID, "err", err)
		}
	}
}
