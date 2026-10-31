package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/subscriptions/model"
)

// PromoByCode implements biz.Store.
func (s *Store) PromoByCode(ctx context.Context, code string) (*model.PromoCode, error) {
	return dbtx.First[model.PromoCode](dbtx.Conn(ctx, s.db).Where("code = ?", code))
}

// TakePromo implements biz.Store.
func (s *Store) TakePromo(ctx context.Context, id string, now time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.PromoCode{}).
		Where("id = ? AND is_active AND (max_redemptions IS NULL OR redeemed_count < max_redemptions)", id).
		Updates(map[string]any{"redeemed_count": gorm.Expr("redeemed_count + 1"), "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// CreateRedemption implements biz.Store.
func (s *Store) CreateRedemption(ctx context.Context, r *model.PromoRedemption) error {
	return dup(dbtx.Conn(ctx, s.db).Create(r).Error)
}

// ListPromos implements biz.Store.
func (s *Store) ListPromos(ctx context.Context, limit int) ([]model.PromoCode, error) {
	var rows []model.PromoCode
	err := dbtx.Conn(ctx, s.db).Order("created_at DESC").Limit(limit).Find(&rows).Error
	return rows, err
}

// CreatePromo implements biz.Store.
func (s *Store) CreatePromo(ctx context.Context, p *model.PromoCode) error {
	return dup(dbtx.Conn(ctx, s.db).Create(p).Error)
}

// SetPromoActive implements biz.Store.
func (s *Store) SetPromoActive(ctx context.Context, id string, active bool, now time.Time) (*model.PromoCode, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.PromoCode{}).Where("id = ?", id).
		Updates(map[string]any{"is_active": active, "updated_at": now})
	if res.Error != nil || res.RowsAffected == 0 {
		return nil, res.Error
	}
	return dbtx.First[model.PromoCode](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}
