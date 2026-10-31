package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
)

var _ biz.UsersReadsStore = (*Store)(nil)

// PaidAmong implements biz.UsersReadsStore.
func (s *Store) PaidAmong(ctx context.Context, ids []string, tier enum.SubscriptionTier, now time.Time) ([]string, error) {
	q := dbtx.Conn(ctx, s.db).Model(&model.Entitlement{}).Distinct("user_id").
		Where("user_id IN ? AND status IN ? AND expires_at > ?", ids, current, now)
	if tier != "" {
		q = q.Where("plan = ?", string(tier))
	}
	out := []string{}
	err := q.Pluck("user_id", &out).Error
	return out, err
}
