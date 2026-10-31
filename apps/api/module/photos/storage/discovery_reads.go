package storage

import (
	"context"

	"github.com/lib/pq"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/photos/biz"
)

var _ biz.DiscoveryReadStore = (*Store)(nil)

// ApprovedPhotoCounts implements biz.DiscoveryReadStore.
func (s *Store) ApprovedPhotoCounts(ctx context.Context, userIDs []string) (map[string]biz.ApprovedPhotos, error) {
	var rows []struct {
		UserID string
		Count  int
		MainID string
	}
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT user_id, count(*) AS count, (array_agg(id::text ORDER BY position))[1] AS main_id
		FROM photos
		WHERE user_id = ANY(?::uuid[]) AND deleted_at IS NULL AND moderation_status = ?
		GROUP BY user_id`, pq.StringArray(userIDs), string(enum.PhotoModerationStatusApproved)).Scan(&rows).Error
	out := make(map[string]biz.ApprovedPhotos, len(rows))
	for _, r := range rows {
		out[r.UserID] = biz.ApprovedPhotos{Count: r.Count, MainID: r.MainID}
	}
	return out, err
}
