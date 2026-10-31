// Package biz is the matches module's use cases: creation on a mutual like (MAT-1..5), the reads
// (MAT-10..24), likes-you (MAT-25..28), unmatch and the shared ending (MAT-30..34) and expiring
// matches (MAT-60..65).
package biz

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/observability"
	"api/component/pubsub"
	"api/component/queue"
	"api/component/realtime"
	"api/internal/enum"
	discoveryport "api/module/discovery/port"
	"api/module/matches/model"
)

// Profiles renders public cards (profiles module); hidden members are missing.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]discoveryport.PublicProfile, error)
}

// Blocks reports blocked pairs (profiles / safety module).
type Blocks interface {
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// Entitlements are the plan values of a member (subscriptions).
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
}

// LikePreviews are the blurred main-photo URLs (MAT-27, photos module); a member without one is
// missing.
type LikePreviews interface {
	BlurredPreviews(ctx context.Context, userIDs []string) (map[string]string, error)
}

// LikerRow is one member who liked the viewer.
type LikerRow struct {
	SwiperID   string
	IsSuper    bool
	IsPriority bool
	LikedAt    time.Time
}

// Store persists matches. Calls join the transaction ctx carries (discovery port.TxFrom).
type Store interface {
	// LockPair takes the pair advisory lock until the transaction ends (MAT-3).
	LockPair(ctx context.Context, low, high string) error
	// ReverseLike reports a like or super like of swiperID on targetID.
	ReverseLike(ctx context.Context, swiperID, targetID string) (found, isSuper bool, err error)
	// InsertMatch inserts unless the pair exists (ON CONFLICT DO NOTHING); nil when it existed.
	InsertMatch(ctx context.Context, m model.Match) (*model.Match, error)
	FindPair(ctx context.Context, low, high string) (*model.Match, error)
	Find(ctx context.Context, id string) (*model.Match, error)
	// ActiveFor is an active match the viewer is in.
	ActiveFor(ctx context.Context, viewerID, matchID string) (*model.Match, error)
	Unseen(ctx context.Context, viewerID string, limit int) ([]model.Match, error)
	MarkSeen(ctx context.Context, m model.Match, viewerID string, now time.Time) error
	// List pages the viewer's active matches, newest first, after the keyset (zero = start).
	List(ctx context.Context, viewerID string, afterAt time.Time, afterID string, limit int) ([]model.Match, error)
	// End ends the match if still active (and still due when dueBy is set); false when not.
	End(ctx context.Context, id string, reason model.EndedReason, endedBy *string, now time.Time, dueBy *time.Time) (bool, error)
	ActiveOf(ctx context.Context, userID string) ([]model.Match, error)
	ActiveBetween(ctx context.Context, low, high string) (*model.Match, error)
	ClearExpiry(ctx context.Context, matchID string) error
	// Extend applies MAT-64 if still allowed; false when not.
	Extend(ctx context.Context, id, by string, expiresAt, now time.Time) (bool, error)
	// HasMessage reports a conversation of the match with a message.
	HasMessage(ctx context.Context, matchID string) (bool, error)
	Due(ctx context.Context, now time.Time, limit int) ([]model.Match, error)
	// Partners is everyone the viewer ever matched (DIS-3, MAT-6).
	Partners(ctx context.Context, viewerID string) ([]string, error)
	Likers(ctx context.Context, viewerID string, limit int) ([]LikerRow, error)
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock        clock.Clock
	Log          *slog.Logger
	PubSub       pubsub.PubSub
	Realtime     realtime.Sender
	Jobs         queue.Enqueuer
	Analytics    observability.Analytics
	Profiles     Profiles
	Blocks       Blocks
	Entitlements Entitlements
	Previews     LikePreviews
}

func publish(ctx context.Context, d Deps, topic string, payload any) {
	raw, err := json.Marshal(payload)
	if err == nil {
		err = d.PubSub.Publish(ctx, topic, raw)
	}
	if err != nil {
		d.Log.WarnContext(ctx, "match event not published", "topic", topic, "err", err)
	}
}

func send(ctx context.Context, d Deps, userID, typ string, data any) {
	e, err := realtime.NewEnvelope(typ, data)
	if err == nil {
		err = d.Realtime.SendToUser(ctx, userID, e)
	}
	if err != nil {
		d.Log.WarnContext(ctx, "match realtime not sent", "type", typ, "err", err)
	}
}
