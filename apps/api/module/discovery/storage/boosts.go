package storage

import (
	"context"
	"time"

	"github.com/lib/pq"

	"api/common/dbtx"
	"api/common/ids"
	"api/internal/enum"
	"api/module/discovery/model"
)

// RunningBoosts implements biz.DeckStore.
func (s *Store) RunningBoosts(ctx context.Context) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Boost{}).Distinct("user_id").
		Where("starts_at <= now() AND ends_at > now()").Pluck("user_id", &out).Error
	return out, err
}

// RecordBoostViews implements biz.DeckStore.
func (s *Store) RecordBoostViews(ctx context.Context, userIDs []string) error {
	return dbtx.Conn(ctx, s.db).Exec(`
		UPDATE boosts SET views = views + 1
		WHERE user_id = ANY(?::uuid[]) AND starts_at <= now() AND ends_at > now()`, pq.StringArray(userIDs)).Error
}

// CountPlanBoosts implements biz.BoostStatusStore.
func (s *Store) CountPlanBoosts(ctx context.Context, userID, period string) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Boost{}).
		Where("user_id = ? AND source = ? AND period = ?", userID, string(enum.BoostSourcePlan), period).
		Count(&n).Error
	return int(n), err
}

// RunningBoost implements biz.BoostStatusStore.
func (s *Store) RunningBoost(ctx context.Context, userID string, now time.Time) (*model.Boost, error) {
	return dbtx.First[model.Boost](dbtx.Conn(ctx, s.db).
		Where("user_id = ? AND starts_at <= ? AND ends_at > ?", userID, now, now).Order("starts_at desc"))
}

// PendingSummary implements biz.BoostStatusStore.
func (s *Store) PendingSummary(ctx context.Context, userID string, now time.Time) (*model.Boost, error) {
	return dbtx.First[model.Boost](dbtx.Conn(ctx, s.db).
		Where("user_id = ? AND ends_at <= ? AND summary_seen_at IS NULL", userID, now).Order("ends_at desc"))
}

// InBoostLock implements biz.ActivateBoostStore.
func (s *Store) InBoostLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		if err := dbtx.Conn(ctx, s.db).Exec(`SELECT pg_advisory_xact_lock(hashtext(?))`, "boost:"+userID).Error; err != nil {
			return err
		}
		return fn(ctx)
	})
}

// CreateBoost implements biz.ActivateBoostStore.
func (s *Store) CreateBoost(ctx context.Context, b model.Boost) error {
	b.ID, b.CreatedAt = ids.New(), b.StartsAt
	return dbtx.Conn(ctx, s.db).Create(&b).Error
}

// DismissSummary implements biz.DismissBoostSummaryStore.
func (s *Store) DismissSummary(ctx context.Context, userID, boostID string, now time.Time) error {
	if !ids.Valid(boostID) {
		return nil
	}
	return dbtx.Conn(ctx, s.db).Model(&model.Boost{}).
		Where("id = ? AND user_id = ? AND summary_seen_at IS NULL AND ends_at <= ?", boostID, userID, now).
		Update("summary_seen_at", now).Error
}

// PurgeBoosts implements biz.OnUserPurgedStore.
func (s *Store) PurgeBoosts(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.Boost{}).Error
}
