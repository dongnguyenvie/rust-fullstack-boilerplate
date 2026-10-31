package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
)

var _ biz.MetricsStore = (*Store)(nil)

// SubscriberIDs implements biz.MetricsStore.
func (s *Store) SubscriberIDs(ctx context.Context, dayEnd time.Time) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.Entitlement{}).Distinct("user_id").
		Where("status <> 'REVOKED' AND starts_at < ? AND expires_at >= ?", dayEnd, dayEnd).Pluck("user_id", &out).Error
	return out, err
}

// ActiveSubscriptions implements biz.MetricsStore: each member once on their highest plan.
func (s *Store) ActiveSubscriptions(ctx context.Context, dayEnd time.Time, exclude []string) ([]biz.PlanCount, error) {
	where, args := "", []any{dayEnd, dayEnd}
	if len(exclude) > 0 {
		where, args = " AND e.user_id NOT IN ?", append(args, exclude)
	}
	var rows []biz.PlanCount
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT plan, count(*)::int AS value
		FROM (
			SELECT DISTINCT ON (e.user_id) e.user_id, e.plan
			FROM entitlements e
			WHERE e.status <> 'REVOKED' AND e.starts_at < ? AND e.expires_at >= ?`+where+`
			ORDER BY e.user_id, CASE e.plan WHEN 'PLATINUM' THEN 3 WHEN 'GOLD' THEN 2 WHEN 'PLUS' THEN 1 ELSE 0 END DESC
		) best
		GROUP BY plan`, args...).Scan(&rows).Error
	return rows, err
}

// RevenueUserIDs implements biz.MetricsStore.
func (s *Store) RevenueUserIDs(ctx context.Context, start, end time.Time) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.StoreTransaction{}).Distinct("user_id").
		Where("environment = 'PRODUCTION' AND status <> 'REVOKED' AND purchased_at >= ? AND purchased_at < ?", start, end).
		Pluck("user_id", &out).Error
	return out, err
}

// Revenue implements biz.MetricsStore: App Store price is in milliunits; Play's recurringPrice is
// units + nanos.
func (s *Store) Revenue(ctx context.Context, start, end time.Time, exclude []string) ([]biz.RevenueRow, error) {
	where, args := "", []any{start, end}
	if len(exclude) > 0 {
		where, args = " AND t.user_id NOT IN ?", append(args, exclude)
	}
	var rows []biz.RevenueRow
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT store, currency, sum(amount)::float8 AS value, count(*)::int AS count
		FROM (
			SELECT t.store,
				CASE WHEN t.store = 'APP_STORE' THEN t.payload->'transaction'->>'currency'
					ELSE t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'currencyCode' END AS currency,
				CASE WHEN t.store = 'APP_STORE' THEN (t.payload->'transaction'->>'price')::numeric / 1000
					ELSE (t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'units')::numeric
						+ coalesce((t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'nanos')::numeric, 0) / 1000000000
				END AS amount
			FROM store_transactions t
			WHERE t.environment = 'PRODUCTION' AND t.status <> 'REVOKED'
				AND t.purchased_at >= ? AND t.purchased_at < ?`+where+`
		) priced
		GROUP BY store, currency, amount IS NULL`, args...).Scan(&rows).Error
	return rows, err
}
