package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
	usersport "api/module/users/port"
)

// Balances are the purchased consumables (SUB-43, SUB-44; subscriptions). Spend joins the
// transaction ctx carries (common/dbtx); ref dedupes a spend.
type Balances interface {
	Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error)
	Spend(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) (bool, error)
}

// LikesReceived counts the likes and super likes a member received in [from, to) (swipes).
type LikesReceived interface {
	LikesReceived(ctx context.Context, targetID string, from, to time.Time) (int, error)
}

// BoostStatusStore is what the Boost status reads from storage.
type BoostStatusStore interface {
	CountPlanBoosts(ctx context.Context, userID, period string) (int, error)
	RunningBoost(ctx context.Context, userID string, now time.Time) (*model.Boost, error)
	// PendingSummary is the latest ended Boost whose summary was not dismissed.
	PendingSummary(ctx context.Context, userID string, now time.Time) (*model.Boost, error)
}

// BoostRun is one spent Boost and how it went (DIS-104, DIS-105).
type BoostRun struct {
	ID       string
	StartsAt time.Time
	EndsAt   time.Time
	// Views is about the number of people whose deck showed the owner while it ran.
	Views int
	// Likes are the likes and super likes received while it ran (still stored).
	Likes int
}

// BoostStatus is DIS-105: the allowance, the running Boost and the summary still to show.
type BoostStatus struct {
	Remaining int
	// Balance is SUB-44: purchased Boosts left, spent after the monthly allowance.
	Balance          int
	MonthlyAllowance int
	// ResetsAt is the next local 1st of the month; nil when the plan includes no Boosts.
	ResetsAt *time.Time
	Active   *BoostRun
	Summary  *BoostRun
}

// boostReader is the Boost status and the member checks, shared by the Boost use cases.
type boostReader struct {
	store BoostStatusStore
	d     Deps
}

// status is DIS-105.
func (b boostReader) status(ctx context.Context, userID string) (BoostStatus, error) {
	m, err := b.member(ctx, userID)
	if err != nil {
		return BoostStatus{}, err
	}
	now := b.d.Clock.Now()
	loc := Zone(m.TimeZone)
	period := localMonth(now, loc)
	allowance, err := b.allowance(ctx, userID)
	if err != nil {
		return BoostStatus{}, err
	}
	balance, err := b.d.Balances.Balance(ctx, userID, enum.ConsumableKindBoosts)
	if err != nil {
		return BoostStatus{}, err
	}
	spent, err := b.store.CountPlanBoosts(ctx, userID, period)
	if err != nil {
		return BoostStatus{}, err
	}
	active, err := b.store.RunningBoost(ctx, userID, now)
	if err != nil {
		return BoostStatus{}, err
	}
	summary, err := b.store.PendingSummary(ctx, userID, now)
	if err != nil {
		return BoostStatus{}, err
	}
	s := BoostStatus{Remaining: max(0, allowance-spent), Balance: balance, MonthlyAllowance: allowance}
	if allowance > 0 {
		r := nextMonthStart(period, loc)
		s.ResetsAt = &r
	}
	if s.Active, err = b.run(ctx, active); err != nil {
		return BoostStatus{}, err
	}
	if s.Summary, err = b.run(ctx, summary); err != nil {
		return BoostStatus{}, err
	}
	return s, nil
}

func (b boostReader) allowance(ctx context.Context, userID string) (int, error) {
	q, err := b.d.Entitlements.Quota(ctx, userID, enum.QuotaKindBoosts)
	if err != nil || q == nil {
		return 0, err
	}
	return *q, nil
}

// member is the Boost owner; an unknown or onboarding member is ONBOARDING_REQUIRED.
func (b boostReader) member(ctx context.Context, userID string) (*usersport.DiscoveryMember, error) {
	m, err := b.d.Members.DiscoveryMember(ctx, userID)
	if err != nil {
		return nil, err
	}
	if m == nil || m.Status == string(enum.MemberStatusOnboarding) {
		return nil, model.ErrOnboardingRequired
	}
	return m, nil
}

func (b boostReader) run(ctx context.Context, boost *model.Boost) (*BoostRun, error) {
	if boost == nil {
		return nil, nil
	}
	likes, err := b.d.Likes.LikesReceived(ctx, boost.UserID, boost.StartsAt, boost.EndsAt)
	if err != nil {
		return nil, err
	}
	return &BoostRun{ID: boost.ID, StartsAt: boost.StartsAt, EndsAt: boost.EndsAt, Views: boost.Views, Likes: likes}, nil
}

// localMonth is DIS-100: the member's local calendar month, YYYY-MM.
func localMonth(now time.Time, loc *time.Location) string { return now.In(loc).Format("2006-01") }

// nextMonthStart is 00:00 local on the 1st after period.
func nextMonthStart(period string, loc *time.Location) time.Time {
	start, err := time.ParseInLocation("2006-01", period, loc)
	if err != nil {
		return time.Time{}
	}
	return start.AddDate(0, 1, 0).UTC()
}
