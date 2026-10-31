package biz

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/component/cache"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// PlanRow is one current (ACTIVE / GRACE, not ended) entitlement.
type PlanRow struct {
	Plan      enum.SubscriptionTier
	ExpiresAt time.Time
}

// EntitlementsStore is what the entitlements need from storage.
type EntitlementsStore interface {
	txStore
	CurrentPlans(ctx context.Context, userID string, now time.Time) ([]PlanRow, error)
}

type cachedPlan struct {
	Plan enum.SubscriptionTier `json:"plan"`
	// Until is the soonest end of a current row: the cached plan may be stale after it.
	Until *time.Time `json:"until"`
}

// Entitlements is SUB-4: what a member's plan grants, computed server-side (P7.3). The highest
// ACTIVE / GRACE plan that has not ended wins. It is the provider of every module's Entitlements.
type Entitlements struct {
	store EntitlementsStore
	d     Deps
	cache cache.Typed[cachedPlan]
}

// NewEntitlements builds the service.
func NewEntitlements(store EntitlementsStore, d Deps) *Entitlements {
	return &Entitlements{store: store, d: d, cache: cache.NewTyped[cachedPlan](d.Cache, model.EntitlementCachePrefix)}
}

// PlanOf is the member's plan, cached until the soonest end of a current row (SUB-15).
func (e *Entitlements) PlanOf(ctx context.Context, userID string) (enum.SubscriptionTier, error) {
	now := e.d.Clock.Now()
	if c, ok, err := e.cache.Get(ctx, userID); err == nil && ok && (c.Until == nil || c.Until.After(now)) {
		return c.Plan, nil
	}
	c, err := e.compute(ctx, userID, now)
	if err != nil {
		return "", err
	}
	if err := e.cache.Set(ctx, userID, c, model.EntitlementCacheTTL); err != nil {
		e.d.Log.WarnContext(ctx, "subscriptions: plan not cached", "err", err)
	}
	return c.Plan, nil
}

// PlanFromDatabase bypasses the cache (detects started / ended).
func (e *Entitlements) PlanFromDatabase(ctx context.Context, userID string) (enum.SubscriptionTier, error) {
	c, err := e.compute(ctx, userID, e.d.Clock.Now())
	return c.Plan, err
}

// Invalidate drops the cached plan.
func (e *Entitlements) Invalidate(ctx context.Context, userID string) {
	if err := e.cache.Delete(ctx, userID); err != nil {
		e.d.Log.WarnContext(ctx, "subscriptions: plan cache not dropped", "user", userID, "err", err)
	}
}

// Has is whether the member's plan grants f.
func (e *Entitlements) Has(ctx context.Context, userID string, f enum.PaidFeature) (bool, error) {
	plan, err := e.PlanOf(ctx, userID)
	if err != nil {
		return false, err
	}
	return model.HasFeature(plan, f), nil
}

func (e *Entitlements) compute(ctx context.Context, userID string, now time.Time) (cachedPlan, error) {
	rows, err := e.store.CurrentPlans(ctx, userID, now)
	if err != nil {
		return cachedPlan{}, err
	}
	best := cachedPlan{Plan: enum.SubscriptionTierFree}
	for _, r := range rows {
		if model.TierRank[r.Plan] > model.TierRank[best.Plan] {
			best.Plan = r.Plan
		}
		// A lower plan may end first: the cache is only right until the soonest end of any row.
		if best.Until == nil || r.ExpiresAt.Before(*best.Until) {
			best.Until = ptr(r.ExpiresAt)
		}
	}
	return best, nil
}

// afterChange runs inside the transaction of a plan change: it announces started / ended
// (ENG-91), so the event commits with the change; the cache drop and the analytics event follow
// the commit.
func (e *Entitlements) afterChange(ctx context.Context, userID string, before enum.SubscriptionTier, productID, store *string) error {
	dbtx.AfterCommit(ctx, func(ctx context.Context) { e.Invalidate(ctx, userID) })
	after, err := e.PlanFromDatabase(ctx, userID)
	if err != nil {
		return err
	}
	ev := model.SubscriptionEvent{UserID: userID, ProductID: productID, Store: store}
	var event, topic string
	switch {
	case before == enum.SubscriptionTierFree && after != enum.SubscriptionTierFree:
		ev.Plan, event, topic = after, "subscription_started", model.TopicStarted
	case before != enum.SubscriptionTierFree && after == enum.SubscriptionTierFree:
		ev.Plan, event, topic = before, "subscription_ended", model.TopicEnded
	default:
		return nil
	}
	dbtx.AfterCommit(ctx, func(context.Context) {
		e.d.Analytics.Capture(userID, event, map[string]any{
			"plan": string(ev.Plan), "store": orUnknown(store), "product_id": orUnknown(productID),
		})
	})
	return e.d.Events.Publish(ctx, topic, ev)
}

func orUnknown(s *string) string {
	if s == nil {
		return "unknown"
	}
	return *s
}
