package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/internal/enum"
	"api/module/discovery/model"
)

// BoostMember is what Boosts read about the member.
type BoostMember struct {
	Status   enum.MemberStatus
	TimeZone string
}

// BoostStore persists Boosts.
type BoostStore interface {
	// BoostMember returns nil for an unknown member.
	BoostMember(ctx context.Context, userID string) (*BoostMember, error)
	CountPlanBoosts(ctx context.Context, userID, period string) (int, error)
	RunningBoost(ctx context.Context, userID string, now time.Time) (*model.Boost, error)
	// PendingSummary is the latest ended Boost whose summary was not dismissed.
	PendingSummary(ctx context.Context, userID string, now time.Time) (*model.Boost, error)
	// LikesDuring counts likes and super likes the member received in [from, to).
	LikesDuring(ctx context.Context, userID string, from, to time.Time) (int, error)
	// InBoostLock runs fn in a transaction holding the member's Boost advisory lock; ctx carries
	// the transaction (port.WithTx) and the store calls inside it join it.
	InBoostLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error
	CreateBoost(ctx context.Context, b model.Boost) error
	DismissSummary(ctx context.Context, userID, boostID string, now time.Time) error
	PurgeBoosts(ctx context.Context, userID string) error
}

// BoostRun is one spent Boost and how it went (DIS-104, DIS-105).
type BoostRun struct {
	ID       string    `json:"id"`
	StartsAt time.Time `json:"startsAt"`
	EndsAt   time.Time `json:"endsAt"`
	Views    int       `json:"views" doc:"About the number of people whose deck showed the owner while it ran"`
	Likes    int       `json:"likes" doc:"Likes and super likes received while it ran (still stored)"`
}

// BoostStatus is DIS-105: the allowance, the running Boost and the summary still to show.
type BoostStatus struct {
	Remaining        int        `json:"remaining"`
	Balance          int        `json:"balance" doc:"SUB-44: purchased Boosts left; spent after the monthly allowance"`
	MonthlyAllowance int        `json:"monthlyAllowance"`
	ResetsAt         *time.Time `json:"resetsAt" doc:"Next local 1st of the month; null when the plan includes no Boosts"`
	Active           *BoostRun  `json:"active"`
	Summary          *BoostRun  `json:"summary" doc:"Latest ended Boost whose summary was not dismissed"`
}

// Boosts are DIS-100..105.
type Boosts struct {
	store BoostStore
	d     Deps
}

// NewBoosts returns the Boosts use cases.
func NewBoosts(store BoostStore, d Deps) *Boosts { return &Boosts{store: store, d: d} }

// Status is DIS-105.
func (b *Boosts) Status(ctx context.Context, userID string) (BoostStatus, error) {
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

// Activate is DIS-101: one Boost at a time, from this month's plan allowance, then the purchased
// balance (SUB-44); locked per member.
func (b *Boosts) Activate(ctx context.Context, userID string) (BoostStatus, error) {
	m, err := b.member(ctx, userID)
	if err != nil {
		return BoostStatus{}, err
	}
	if m.Status == enum.MemberStatusPaused {
		return BoostStatus{}, model.ErrProfilePaused
	}
	allowance, err := b.allowance(ctx, userID)
	if err != nil {
		return BoostStatus{}, err
	}
	loc := Zone(m.TimeZone)
	err = b.store.InBoostLock(ctx, userID, func(ctx context.Context) error {
		now := b.d.Clock.Now()
		period := localMonth(now, loc)
		running, err := b.store.RunningBoost(ctx, userID, now)
		if err != nil {
			return err
		}
		if running != nil {
			return model.ErrBoostActive
		}
		spent, err := b.store.CountPlanBoosts(ctx, userID, period)
		if err != nil {
			return err
		}
		source := enum.BoostSourcePlan
		if spent >= allowance {
			ok, err := b.d.Balances.Spend(ctx, userID, enum.ConsumableKindBoosts, period)
			if err != nil {
				return err
			}
			if !ok {
				if allowance == 0 {
					return model.ErrNoBoostsLeft
				}
				return model.ErrNoBoostsLeft.WithDetails(apperror.FieldError{
					Message: "the monthly allowance resets then", Location: "resetsAt",
					Value: nextMonthStart(period, loc).Format(time.RFC3339),
				})
			}
			source = enum.BoostSourcePack
		}
		return b.store.CreateBoost(ctx, model.Boost{
			UserID: userID, Source: string(source), Period: period, StartsAt: now, EndsAt: now.Add(model.BoostDuration),
		})
	})
	if err != nil {
		return BoostStatus{}, err
	}
	return b.Status(ctx, userID)
}

// DismissSummary is DIS-105: an unknown, foreign or already dismissed id is a no-op.
func (b *Boosts) DismissSummary(ctx context.Context, userID, boostID string) (BoostStatus, error) {
	if err := b.store.DismissSummary(ctx, userID, boostID, b.d.Clock.Now()); err != nil {
		return BoostStatus{}, err
	}
	return b.Status(ctx, userID)
}

// Purge is ACC-61: the purge removes the member's Boosts.
func (b *Boosts) Purge(ctx context.Context, userID string) error {
	return b.store.PurgeBoosts(ctx, userID)
}

func (b *Boosts) allowance(ctx context.Context, userID string) (int, error) {
	q, err := b.d.Entitlements.Quota(ctx, userID, enum.QuotaKindBoosts)
	if err != nil || q == nil {
		return 0, err
	}
	return *q, nil
}

func (b *Boosts) member(ctx context.Context, userID string) (*BoostMember, error) {
	m, err := b.store.BoostMember(ctx, userID)
	if err != nil {
		return nil, err
	}
	if m == nil || m.Status == enum.MemberStatusOnboarding {
		return nil, model.ErrOnboardingRequired
	}
	return m, nil
}

func (b *Boosts) run(ctx context.Context, boost *model.Boost) (*BoostRun, error) {
	if boost == nil {
		return nil, nil
	}
	likes, err := b.store.LikesDuring(ctx, boost.UserID, boost.StartsAt, boost.EndsAt)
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
