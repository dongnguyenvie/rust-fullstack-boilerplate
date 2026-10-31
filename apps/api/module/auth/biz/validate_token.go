package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/auth/model"
)

// MemberCheckStore answers the per-request checks of a member token.
type MemberCheckStore interface {
	// FindLiveSession returns the session when it is not revoked nor expired, or nil.
	FindLiveSession(ctx context.Context, id string, now time.Time) (*model.Session, error)
	// TouchLastActive stamps users.last_active_at (DIS-80).
	TouchLastActive(ctx context.Context, userID string, now time.Time) error
}

type cachedSession struct {
	UserID string `json:"userId"`
	Status string `json:"status"`
}

// ValidateMemberToken implements middleware.MemberValidator: a member access token whose session
// is live (ACC-30, ACC-36) and whose member is not deleted, suspended or banned. The lookup is
// cached ActiveCacheTTL with the status, so a cached refused status is refused too; revocation and
// deletion drop the entry.
func (s *Service) ValidateMemberToken(ctx context.Context, token string) (reqctx.Member, error) {
	claims, err := s.Tokens.Parse(token, tokenprovider.AudienceMember)
	if err != nil || claims.Subject == "" || claims.SessionID == "" {
		return reqctx.Member{}, apperror.Unauthenticated("invalid or expired access token")
	}
	key := sessionCacheKey(claims.SessionID)
	if raw, ok, err := s.Cache.Get(ctx, key); err == nil && ok {
		var c cachedSession
		if json.Unmarshal(raw, &c) == nil && c.UserID == claims.Subject {
			if memberRefused(c.Status) {
				return reqctx.Member{}, apperror.Unauthenticated("session ended")
			}
			s.touchLastActive(ctx, c.UserID)
			return reqctx.Member{UserID: c.UserID, SessionID: claims.SessionID, Status: c.Status}, nil
		}
	}
	now := s.Clock.Now()
	sess, err := s.Store.FindLiveSession(ctx, claims.SessionID, now)
	if err != nil {
		return reqctx.Member{}, err
	}
	if sess == nil || sess.UserID != claims.Subject {
		return reqctx.Member{}, apperror.Unauthenticated("session ended")
	}
	member, err := s.Store.FindMember(ctx, claims.Subject)
	if err != nil {
		return reqctx.Member{}, err
	}
	if member == nil || memberRefused(member.Status) {
		return reqctx.Member{}, apperror.Unauthenticated("session ended")
	}
	if raw, err := json.Marshal(cachedSession{UserID: member.ID, Status: member.Status}); err == nil {
		if err := s.Cache.Set(ctx, key, raw, model.ActiveCacheTTL); err != nil {
			s.Log.WarnContext(ctx, "auth: session check not cached", "err", err)
		}
	}
	s.touchLastActive(ctx, member.ID)
	return reqctx.Member{UserID: member.ID, SessionID: claims.SessionID, Status: member.Status}, nil
}

// memberRefused reports a status the member token check refuses like a revoked session (ACC-36):
// deleted, suspended or banned.
func memberRefused(status string) bool {
	switch enum.MemberStatus(status) {
	case enum.MemberStatusDeleted, enum.MemberStatusSuspended, enum.MemberStatusBanned:
		return true
	}
	return false
}

// touchLastActive stamps users.last_active_at at most once per LastActiveThrottle per member
// (DIS-80), in the request path: the first request of a throttle window claims it in the cache and
// runs one UPDATE (bounded by the request deadline and statement_timeout, ENG-575). It never fails
// the request: a cache error skips the stamp, a failed UPDATE releases the claim so the next
// request retries.
func (s *Service) touchLastActive(ctx context.Context, userID string) {
	key := "last-active:" + userID
	n, err := s.Cache.Incr(ctx, key, model.LastActiveThrottle)
	if err != nil || n != 1 {
		return // claimed already in this window, or the cache is down: skip the stamp
	}
	if err := s.Store.TouchLastActive(ctx, userID, s.Clock.Now()); err != nil {
		s.Log.WarnContext(ctx, "auth: last active not stored", "userId", userID, "err", err)
		if err := s.Cache.Delete(ctx, key); err != nil {
			s.Log.WarnContext(ctx, "auth: last active claim not released", "userId", userID, "err", err)
		}
	}
}
