package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/auth/biz"
)

var _ biz.SubscriptionsReadsStore = (*Store)(nil)

// SubscriptionsSharesDevice implements biz.SubscriptionsReadsStore.
func (s *Store) SubscriptionsSharesDevice(ctx context.Context, a, b string) (bool, error) {
	var hit bool
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT EXISTS (
		SELECT 1 FROM sessions x JOIN sessions y ON y.device_id = x.device_id WHERE x.user_id = ? AND y.user_id = ?)`, a, b).
		Scan(&hit).Error
	return hit, err
}
