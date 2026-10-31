package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
)

var _ biz.DiscoveryReadStore = (*Store)(nil)

// CurrentPlansAmong implements biz.DiscoveryReadStore.
func (s *Store) CurrentPlansAmong(ctx context.Context, userIDs []string, now time.Time) (map[string][]enum.SubscriptionTier, error) {
	var rows []model.Entitlement
	err := dbtx.Conn(ctx, s.db).Select("user_id", "plan").
		Where("user_id IN ? AND status IN ? AND expires_at > ?", userIDs, current, now).Find(&rows).Error
	out := map[string][]enum.SubscriptionTier{}
	for _, r := range rows {
		out[r.UserID] = append(out[r.UserID], enum.SubscriptionTier(r.Plan))
	}
	return out, err
}
