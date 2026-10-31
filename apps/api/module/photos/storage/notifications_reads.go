package storage

import (
	"context"

	"github.com/lib/pq"

	"api/common/dbtx"
	"api/module/photos/biz"
)

var _ biz.NotificationsReadStore = (*Store)(nil)

// LivePhotoCounts implements biz.NotificationsReadStore.
func (s *Store) LivePhotoCounts(ctx context.Context, userIDs []string) (map[string]int, error) {
	var rows []struct {
		UserID string
		Count  int
	}
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT user_id::text AS user_id, count(*) AS count FROM photos
		WHERE user_id = ANY(?::uuid[]) AND deleted_at IS NULL GROUP BY user_id`, pq.StringArray(userIDs)).Scan(&rows).Error
	out := make(map[string]int, len(rows))
	for _, r := range rows {
		out[r.UserID] = r.Count
	}
	return out, err
}
