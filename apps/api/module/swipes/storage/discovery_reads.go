package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/swipes/model"
	"api/module/swipes/port"
)

var _ port.DiscoveryReadStore = (*Store)(nil)

// LikesReceived implements port.DiscoveryReadStore.
func (s *Store) LikesReceived(ctx context.Context, targetID string, from, to time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Swipe{}).
		Where("target_id = ? AND action IN ('LIKE', 'SUPER_LIKE') AND created_at >= ? AND created_at < ?", targetID, from, to).
		Count(&n).Error
	return int(n), err
}
