// Package biz is the swipes module's use cases: like, pass and super like (DIS-25..43), the
// allowances (DIS-30..41), rewind (DIS-50..55) and sent likes (SUB-40).
package biz

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/pubsub"
	"api/internal/enum"
	discoveryport "api/module/discovery/port"
	"api/module/swipes/model"
	"api/module/swipes/port"
)

// Profiles renders public cards (profiles module); hidden members are missing.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]discoveryport.PublicProfile, error)
}

// Blocks reports blocked pairs (profiles / safety module).
type Blocks interface {
	// BlockedAmong is the subset of userIDs that viewerID blocked or was blocked by.
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// Entitlements are the plan values of a member (subscriptions). Quota nil = unlimited.
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
	Quota(ctx context.Context, userID string, kind enum.QuotaKind) (*int, error)
}

// Balances are the purchased consumables (SUB-43..45, subscriptions). Spend and Restore join the
// transaction ctx carries (discovery port.TxFrom); ref is the target member.
type Balances interface {
	Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error)
	Spend(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) (bool, error)
	Restore(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) error
}

// SwipeGuard is SAF-24, SAF-27: hard swipe rate limits (safety module).
type SwipeGuard interface {
	// Consume counts one swipe; it returns when the member may swipe again if over a limit.
	Consume(ctx context.Context, userID string, now time.Time) (*time.Time, error)
}

// ErrSwipeExists is returned by the store when a concurrent request stored the pair first.
var ErrSwipeExists = errors.New("swipe exists")

// Swiper is who swipes.
type Swiper struct {
	ID       string
	TimeZone string
}

// SwiperRow is what the store reads about a swiper or a target.
type SwiperRow struct {
	Status        enum.MemberStatus
	HasLocation   bool
	TimeZone      string
	Onboarded     bool
	ApprovedPhoto int
}

// Window is a rolling allowance read: how many were used and the oldest one inside the window.
type Window struct {
	Used   int
	Oldest *time.Time
}

// Store persists swipes.
type Store interface {
	// Member returns nil for an unknown member.
	Member(ctx context.Context, userID string) (*SwiperRow, error)
	FindSwipe(ctx context.Context, swiperID, targetID string) (*model.Swipe, error)
	// LikedBy reports a like or super like of swiperID on targetID.
	LikedBy(ctx context.Context, swiperID, targetID string) (bool, error)
	// InSwiperLock runs fn in a transaction holding the member's swipe lock (DIS-52); ctx carries it.
	InSwiperLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error
	// CreateSwipe returns ErrSwipeExists when the pair is already stored.
	CreateSwipe(ctx context.Context, s *model.Swipe) error
	// Sent counts the swiper's swipes of actions since `since` (and the oldest one).
	Sent(ctx context.Context, swiperID string, actions []string, since time.Time) (Window, error)
	// PlanSuperLikes counts super likes from the plan allowance since `since`.
	PlanSuperLikes(ctx context.Context, swiperID string, since time.Time) (int, error)
	LastSwipe(ctx context.Context, swiperID string) (*model.Swipe, error)
	LastRewindAt(ctx context.Context, swiperID string) (*time.Time, error)
	Rewind(ctx context.Context, s *model.Swipe, undoneAt time.Time) error
	// Swiped is every target the viewer swiped (DIS-3).
	Swiped(ctx context.Context, viewerID string) ([]string, error)
	// UnswipedSenders are members who sent actions to the viewer and are still unswiped, newest first.
	UnswipedSenders(ctx context.Context, viewerID string, actions []string) ([]string, error)
	SentLikes(ctx context.Context, swiperID string, since time.Time, limit int) ([]SentLikeRow, error)
	Purge(ctx context.Context, userID string) error
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock        clock.Clock
	Log          *slog.Logger
	PubSub       pubsub.PubSub
	Profiles     Profiles
	Blocks       Blocks
	Entitlements Entitlements
	Balances     Balances
	Guard        SwipeGuard
	Matcher      port.Matcher
}

var positive = []string{string(enum.SwipeActionLike), string(enum.SwipeActionSuperLike)}

func isPositive(a string) bool {
	return a == string(enum.SwipeActionLike) || a == string(enum.SwipeActionSuperLike)
}

func publish(ctx context.Context, d Deps, topic string, s *model.Swipe, matchID *string) {
	raw, err := json.Marshal(model.SwipeEvent{
		SwipeID: s.ID, SwiperID: s.SwiperID, TargetID: s.TargetID, Action: enum.SwipeAction(s.Action),
		MatchID: matchID, CreatedAt: s.CreatedAt,
	})
	if err == nil {
		err = d.PubSub.Publish(ctx, topic, raw)
	}
	if err != nil {
		d.Log.WarnContext(ctx, "swipe event not published", "topic", topic, "err", err)
	}
}

func toPort(s *model.Swipe) port.Swipe {
	return port.Swipe{ID: s.ID, SwiperID: s.SwiperID, TargetID: s.TargetID, Action: enum.SwipeAction(s.Action), CreatedAt: s.CreatedAt}
}
