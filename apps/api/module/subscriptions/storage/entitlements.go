package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
)

// CurrentPlans implements biz.Store.
func (s *Store) CurrentPlans(ctx context.Context, userID string, now time.Time) ([]biz.PlanRow, error) {
	var rows []model.Entitlement
	err := dbtx.Conn(ctx, s.db).Select("plan", "expires_at").
		Where("user_id = ? AND status IN ? AND expires_at > ?", userID, current, now).Find(&rows).Error
	out := make([]biz.PlanRow, 0, len(rows))
	for _, r := range rows {
		out = append(out, biz.PlanRow{Plan: enum.SubscriptionTier(r.Plan), ExpiresAt: r.ExpiresAt})
	}
	return out, err
}

// CurrentEntitlement implements biz.Store.
func (s *Store) CurrentEntitlement(ctx context.Context, userID string, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error) {
	q := dbtx.Conn(ctx, s.db).Where("user_id = ? AND status IN ? AND expires_at > ?", userID, current, now)
	if plan != "" {
		q = q.Where("plan = ?", string(plan))
	}
	return dbtx.First[model.Entitlement](q.Order("expires_at DESC"))
}

// CreateEntitlement implements biz.Store.
func (s *Store) CreateEntitlement(ctx context.Context, e *model.Entitlement) error {
	return dbtx.Conn(ctx, s.db).Create(e).Error
}

// UpsertStoreEntitlement implements biz.Store.
func (s *Store) UpsertStoreEntitlement(ctx context.Context, e *model.Entitlement) error {
	return dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "transaction_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"plan", "expires_at", "status", "updated_at"}),
	}).Create(e).Error
}

// ExtendEntitlement implements biz.Store.
func (s *Store) ExtendEntitlement(ctx context.Context, id string, expiresAt, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Entitlement{}).Where("id = ?", id).
		Updates(map[string]any{"expires_at": expiresAt, "updated_at": now}).Error
}

// RunningGrant implements biz.Store.
func (s *Store) RunningGrant(ctx context.Context, userID string, source enum.EntitlementSource, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error) {
	return dbtx.First[model.Entitlement](dbtx.Conn(ctx, s.db).
		Where("user_id = ? AND source = ? AND plan = ? AND status = ? AND expires_at > ?",
			userID, string(source), string(plan), string(enum.EntitlementStatusActive), now).
		Order("expires_at DESC"))
}

// DueEntitlements implements biz.Store.
func (s *Store) DueEntitlements(ctx context.Context, now time.Time, limit int) ([]model.Entitlement, error) {
	var rows []model.Entitlement
	err := dbtx.Conn(ctx, s.db).Where("status IN ? AND expires_at <= ?", current, now).Limit(limit).Find(&rows).Error
	return rows, err
}

// EndGrant implements biz.Store.
func (s *Store) EndGrant(ctx context.Context, id string, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Entitlement{}).
		Where("id = ? AND status = ? AND expires_at <= ?", id, string(enum.EntitlementStatusActive), now).
		Updates(map[string]any{"status": string(enum.EntitlementStatusExpired), "updated_at": now}).Error
}
