package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/swipes/port"
)

var _ port.MatchesReadStore = (*Store)(nil)

// Likers implements port.MatchesReadStore.
func (s *Store) Likers(ctx context.Context, viewerID string, exclude []string, limit int) ([]port.Liker, error) {
	q := dbtx.Conn(ctx, s.db).Table("swipes s").
		Select("s.swiper_id, (s.action = 'SUPER_LIKE') AS is_super, s.is_priority, s.created_at AS liked_at").
		Where("s.target_id = ? AND s.action IN ('LIKE', 'SUPER_LIKE')", viewerID).
		Where("NOT EXISTS (SELECT 1 FROM swipes mine WHERE mine.swiper_id = ? AND mine.target_id = s.swiper_id)", viewerID)
	if len(exclude) > 0 {
		q = q.Where("s.swiper_id NOT IN ?", exclude)
	}
	var rows []port.Liker
	err := q.Order("(s.action = 'SUPER_LIKE') DESC, s.is_priority DESC, s.created_at DESC, s.swiper_id DESC").
		Limit(limit).Scan(&rows).Error
	return rows, err
}
