package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/discovery/model"
)

// ActivateBoostStore is what activating a Boost needs from storage.
type ActivateBoostStore interface {
	BoostStatusStore
	// InBoostLock runs fn in a transaction holding the member's Boost advisory lock; ctx carries
	// the transaction (common/dbtx) and the store calls inside it join it.
	InBoostLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error
	CreateBoost(ctx context.Context, b model.Boost) error
}

// ActivateBoost is DIS-101: one Boost at a time, from this month's plan allowance, then the
// purchased balance (SUB-44); locked per member.
type ActivateBoost struct {
	store ActivateBoostStore
	r     boostReader
	d     Deps
}

// NewActivateBoost returns the use case.
func NewActivateBoost(store ActivateBoostStore, d Deps) *ActivateBoost {
	return &ActivateBoost{store: store, r: boostReader{store: store, d: d}, d: d}
}

// Run starts a Boost and returns the new status.
func (u *ActivateBoost) Run(ctx context.Context, userID string) (BoostStatus, error) {
	m, err := u.r.member(ctx, userID)
	if err != nil {
		return BoostStatus{}, err
	}
	if m.Status == string(enum.MemberStatusPaused) {
		return BoostStatus{}, model.ErrProfilePaused
	}
	allowance, err := u.r.allowance(ctx, userID)
	if err != nil {
		return BoostStatus{}, err
	}
	loc := Zone(m.TimeZone)
	err = u.store.InBoostLock(ctx, userID, func(ctx context.Context) error {
		return u.spend(ctx, userID, allowance, loc)
	})
	if err != nil {
		return BoostStatus{}, err
	}
	return u.r.status(ctx, userID)
}

// spend creates the Boost inside the member's lock: the plan allowance first, then a purchased one.
func (u *ActivateBoost) spend(ctx context.Context, userID string, allowance int, loc *time.Location) error {
	now := u.d.Clock.Now()
	period := localMonth(now, loc)
	running, err := u.store.RunningBoost(ctx, userID, now)
	if err != nil {
		return err
	}
	if running != nil {
		return model.ErrBoostActive
	}
	spent, err := u.store.CountPlanBoosts(ctx, userID, period)
	if err != nil {
		return err
	}
	source := enum.BoostSourcePlan
	if spent >= allowance {
		ok, err := u.d.Balances.Spend(ctx, userID, enum.ConsumableKindBoosts, period)
		if err != nil {
			return err
		}
		if !ok {
			if allowance == 0 {
				return model.ErrNoBoostsLeft
			}
			return model.ErrNoBoostsLeft.WithExtra("resetsAt", nextMonthStart(period, loc).Format(time.RFC3339))
		}
		source = enum.BoostSourcePack
	}
	return u.store.CreateBoost(ctx, model.Boost{
		UserID: userID, Source: string(source), Period: period, StartsAt: now, EndsAt: now.Add(model.BoostDuration),
	})
}
