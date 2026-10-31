package biz

import (
	"context"
	"errors"
	"math"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	discoveryport "api/module/discovery/port"
	profilesport "api/module/profiles/port"
	"api/module/swipes/model"
	"api/module/swipes/port"
	usersport "api/module/users/port"
)

// Profiles renders public cards (profiles module); hidden members are missing.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]profilesport.PublicProfile, error)
}

// Blocks reports blocked pairs (safety module).
type Blocks interface {
	// BlockedAmong is the subset of userIDs that viewerID blocked or was blocked by.
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// SwipeGuard is SAF-24, SAF-27: hard swipe rate limits (safety module).
type SwipeGuard interface {
	// Consume counts one swipe; it returns when the member may swipe again if over a limit.
	Consume(ctx context.Context, userID string, now time.Time) (*time.Time, error)
}

// Matcher creates matches inside the swipe transaction (matches module).
type Matcher = port.Matcher

// Members reads a swiper or a target (users module).
type Members interface {
	// Member is nil for an unknown member.
	Member(ctx context.Context, userID string) (*usersport.SwipeMember, error)
	// ActiveAmong is the set of ids that are ACTIVE members.
	ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// Photos counts approved photos (photos module).
type Photos interface {
	// ApprovedCounts is the live APPROVED photos per member; one without any is missing.
	ApprovedCounts(ctx context.Context, userIDs []string) (map[string]int, error)
}

// ErrSwipeExists is returned by the store when a concurrent request stored the pair first.
var ErrSwipeExists = errors.New("swipe exists")

// SwipeStore is what swipe needs from storage.
type SwipeStore interface {
	LimiterStore
	FindSwipe(ctx context.Context, swiperID, targetID string) (*model.Swipe, error)
	// LikedBy reports a like or super like of swiperID on targetID.
	LikedBy(ctx context.Context, swiperID, targetID string) (bool, error)
	// InSwiperLock runs fn in a transaction holding the member's swipe lock (DIS-52); ctx carries it.
	InSwiperLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error
	// CreateSwipe returns ErrSwipeExists when the pair is already stored.
	CreateSwipe(ctx context.Context, s *model.Swipe) error
}

// SwipeView is a stored swipe as the client sees it.
type SwipeView struct {
	ID        string
	TargetID  string
	Action    enum.SwipeAction
	CreatedAt time.Time
}

// MatchView is the "It's a match" payload of a swipe that completed a pair (MAT-10).
type MatchView struct {
	MatchID     string
	CreatedAt   time.Time
	IsSuperLike bool
	ExpiresAt   *time.Time
	CanExtend   bool
	// Other is nil when the member is hidden from the viewer.
	Other *profilesport.PublicProfile
}

// SwipeResult is what swipe returns.
type SwipeResult struct {
	Swipe SwipeView
	// Match is nil for a pass, or when the other member has not liked back.
	Match  *MatchView
	Limits LimitsView
}

var positive = []string{string(enum.SwipeActionLike), string(enum.SwipeActionSuperLike)}

func isPositive(a string) bool {
	return a == string(enum.SwipeActionLike) || a == string(enum.SwipeActionSuperLike)
}

// swipeEvent is the payload of swipes.liked, swipes.superLiked and swipes.rewound.
func swipeEvent(s *model.Swipe, matchID *string) model.SwipeEvent {
	return model.SwipeEvent{
		SwipeID: s.ID, SwiperID: s.SwiperID, TargetID: s.TargetID, Action: enum.SwipeAction(s.Action),
		MatchID: matchID, CreatedAt: s.CreatedAt,
	}
}

func toPort(s *model.Swipe) port.Swipe {
	return port.Swipe{ID: s.ID, SwiperID: s.SwiperID, TargetID: s.TargetID, Action: enum.SwipeAction(s.Action), CreatedAt: s.CreatedAt}
}

func swipeViewOf(s *model.Swipe) SwipeView {
	return SwipeView{ID: s.ID, TargetID: s.TargetID, Action: enum.SwipeAction(s.Action), CreatedAt: s.CreatedAt}
}

// Swipe is like, pass and super like (DIS-25..29), the like limit (DIS-30..35) and super likes
// (DIS-40..43) as they are spent.
type Swipe struct {
	store SwipeStore
	lim   limiter
	d     Deps
}

// NewSwipe returns the use case.
func NewSwipe(store SwipeStore, d Deps) *Swipe {
	return &Swipe{store: store, lim: newLimiter(store, d), d: d}
}

// Run is DIS-25..43: idempotent for the same action; another action on a swiped card is
// ALREADY_SWIPED.
func (w *Swipe) Run(ctx context.Context, userID, targetID string, action enum.SwipeAction) (SwipeResult, error) {
	if targetID == userID {
		return SwipeResult{}, model.ErrNotFound
	}
	swiper, err := w.lim.swiper(ctx, userID)
	if err != nil {
		return SwipeResult{}, err
	}
	existing, err := w.store.FindSwipe(ctx, userID, targetID)
	if err != nil {
		return SwipeResult{}, err
	}
	if existing != nil {
		return w.replay(ctx, swiper, existing, action)
	}
	if err := w.assertTarget(ctx, userID, targetID); err != nil {
		return SwipeResult{}, err
	}
	now := w.d.Clock.Now()
	// SAF-24, SAF-27: hard caps on every swipe, passes included.
	until, err := w.d.Guard.Consume(ctx, userID, now)
	if err != nil {
		return SwipeResult{}, err
	}
	if until != nil {
		return SwipeResult{}, rateLimited(*until, now)
	}

	row := &model.Swipe{SwiperID: userID, TargetID: targetID, Action: string(action), CreatedAt: now}
	var plan reservation
	if action != enum.SwipeActionPass {
		if plan, err = w.plan(ctx, userID); err != nil {
			return SwipeResult{}, err
		}
		// SUB-39: stored on the swipe, so a lapsed plan does not change past likes.
		row.IsPriority = plan.priority
	}
	var match *port.MatchRef
	err = w.store.InSwiperLock(ctx, userID, func(ctx context.Context) error {
		if action != enum.SwipeActionPass {
			if err := w.reserve(ctx, swiper, row, plan, now); err != nil {
				return err
			}
		}
		if err := w.store.CreateSwipe(ctx, row); err != nil {
			return err
		}
		if isPositive(row.Action) {
			m, err := w.d.Matcher.OnPositiveSwipe(ctx, toPort(row))
			if err != nil {
				return err
			}
			match = m
			if m != nil && m.Created {
				// MAT-5: announced once the swipe commits, on a context the client cannot cancel
				// (ENG-489); a rollback drops it.
				ref := *m
				dbtx.AfterCommit(ctx, func(ctx context.Context) {
					if err := w.d.Matcher.AfterCommit(ctx, userID, ref); err != nil {
						w.d.Log.WarnContext(ctx, "match announce failed", "match", ref.MatchID, "err", err)
					}
				})
			}
		}
		// The swipe event commits with the swipe (ENG-91).
		var matchID *string
		if match != nil {
			matchID = &match.MatchID
		}
		switch action {
		case enum.SwipeActionLike:
			return w.d.Events.Publish(ctx, model.TopicLiked, swipeEvent(row, matchID))
		case enum.SwipeActionSuperLike:
			return w.d.Events.Publish(ctx, model.TopicSuperLiked, swipeEvent(row, matchID))
		}
		return nil
	})
	if errors.Is(err, ErrSwipeExists) {
		// DIS-27: a concurrent identical request won the insert.
		winner, ferr := w.store.FindSwipe(ctx, userID, targetID)
		if ferr != nil || winner == nil {
			return SwipeResult{}, errors.Join(err, ferr)
		}
		return w.replay(ctx, swiper, winner, action)
	}
	if err != nil {
		return SwipeResult{}, err
	}

	return w.result(ctx, swiper, row, match)
}

// replay is DIS-27: the same action again returns the original result and uses no allowance.
func (w *Swipe) replay(ctx context.Context, s Swiper, existing *model.Swipe, action enum.SwipeAction) (SwipeResult, error) {
	if existing.Action != string(action) {
		return SwipeResult{}, model.ErrAlreadySwiped.WithExtra("action", existing.Action)
	}
	var match *port.MatchRef
	if isPositive(existing.Action) {
		m, err := w.d.Matcher.MatchBetween(ctx, s.ID, existing.TargetID)
		if err != nil {
			return SwipeResult{}, err
		}
		match = m
	}
	return w.result(ctx, s, existing, match)
}

func (w *Swipe) result(ctx context.Context, s Swiper, row *model.Swipe, m *port.MatchRef) (SwipeResult, error) {
	limits, err := w.lim.limits(ctx, s)
	if err != nil {
		return SwipeResult{}, err
	}
	out := SwipeResult{Swipe: swipeViewOf(row), Limits: limits}
	if m != nil {
		sm := &MatchView{
			MatchID: m.MatchID, CreatedAt: m.CreatedAt, IsSuperLike: m.IsSuperLike,
			ExpiresAt: m.ExpiresAt, CanExtend: m.CanExtend,
		}
		found, err := w.d.Profiles.PublicProfiles(ctx, s.ID, []string{m.OtherUserID})
		if err != nil {
			return SwipeResult{}, err
		}
		if p, ok := found[m.OtherUserID]; ok {
			sm.Other = &p
		}
		out.Match = sm
	}
	return out, nil
}

// reservation is the plan read before the swipe transaction.
type reservation struct {
	priority   bool
	likeLimit  *int
	superLimit *int
}

func (w *Swipe) plan(ctx context.Context, userID string) (reservation, error) {
	var r reservation
	var err error
	if r.priority, err = w.d.Entitlements.Has(ctx, userID, enum.PaidFeaturePriorityLikes); err != nil {
		return r, err
	}
	if r.likeLimit, err = w.d.Entitlements.Quota(ctx, userID, enum.QuotaKindLikes); err != nil {
		return r, err
	}
	r.superLimit, err = w.d.Entitlements.Quota(ctx, userID, enum.QuotaKindSuperLikes)
	return r, err
}

// reserve takes the anti-bot, like and super-like allowances inside the swiper lock, so the counts
// and the insert are one step. Passes are free (DIS-30).
func (w *Swipe) reserve(ctx context.Context, s Swiper, row *model.Swipe, r reservation, now time.Time) error {
	// DIS-33: anti-bot cap on likes + super likes for every tier.
	sends, err := w.store.Sent(ctx, s.ID, positive, now.Add(-model.SendsWindow))
	if err != nil {
		return err
	}
	if sends.Used >= model.AntiBotSendsPerDay && sends.Oldest != nil {
		return rateLimited(sends.Oldest.Add(model.SendsWindow), now)
	}
	if row.Action == string(enum.SwipeActionLike) {
		// DIS-31: the like window (null limit = unlimited, still counted).
		if r.likeLimit == nil {
			return nil
		}
		likes, err := w.store.Sent(ctx, s.ID, []string{string(enum.SwipeActionLike)}, now.Add(-model.LikeWindow))
		if err != nil {
			return err
		}
		if likes.Used >= *r.likeLimit {
			resetsAt := now.Add(model.LikeWindow)
			if likes.Oldest != nil {
				resetsAt = likes.Oldest.Add(model.LikeWindow)
			}
			return model.ErrLikeLimitReached.WithExtra("resetsAt", resetsAtValue(resetsAt))
		}
		return nil
	}
	// SUB-44: the plan's daily allowance first, then the purchased balance.
	source := string(enum.SuperLikeSourcePlan)
	used, err := w.store.PlanSuperLikes(ctx, s.ID, localMidnight(now, s.TimeZone))
	if err != nil {
		return err
	}
	if r.superLimit != nil && used >= *r.superLimit {
		ok, err := w.d.Balances.Spend(ctx, s.ID, enum.ConsumableKindSuperLikes, row.TargetID)
		if err != nil {
			return err
		}
		if !ok {
			return model.ErrSuperLikeLimitReached.WithExtra("resetsAt", resetsAtValue(nextLocalMidnight(now, s.TimeZone)))
		}
		source = string(enum.SuperLikeSourcePack)
	}
	row.SuperLikeSource = &source
	return nil
}

// assertTarget is DIS-26: the target is an active, onboarded member who is not a blocked pair with
// the swiper, and either a deck candidate (DIS-2 photos and location; the 30-day activity rule is
// the deck's alone) or someone who liked the swiper. Anything else is NOT_FOUND (P3.4).
func (w *Swipe) assertTarget(ctx context.Context, userID, targetID string) error {
	t, err := w.d.Members.Member(ctx, targetID)
	if err != nil {
		return err
	}
	if t == nil || t.Status != enum.MemberStatusActive || !t.Onboarded {
		return model.ErrNotFound
	}
	blocked, err := w.d.Blocks.BlockedAmong(ctx, userID, []string{targetID})
	if err != nil {
		return err
	}
	if blocked[targetID] {
		return model.ErrNotFound
	}
	likedMe, err := w.store.LikedBy(ctx, targetID, userID)
	if err != nil || likedMe {
		return err
	}
	if !t.HasLocation {
		return model.ErrNotFound
	}
	photos, err := w.d.Photos.ApprovedCounts(ctx, []string{targetID})
	if err != nil {
		return err
	}
	if photos[targetID] < discoveryport.MinApprovedPhotos {
		return model.ErrNotFound
	}
	return nil
}

func resetsAtValue(at time.Time) string { return at.UTC().Format(time.RFC3339) }

// rateLimited is RATE_LIMITED with resetsAt and retryAfterSeconds (whole seconds, at least 1).
func rateLimited(resetsAt, now time.Time) error {
	secs := max(1, int(math.Ceil(resetsAt.Sub(now).Seconds())))
	return model.ErrRateLimited.WithExtra("resetsAt", resetsAtValue(resetsAt)).WithExtra("retryAfterSeconds", secs)
}
