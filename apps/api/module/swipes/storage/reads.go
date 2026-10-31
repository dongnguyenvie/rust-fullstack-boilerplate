package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/swipes/port"
)

var _ port.ReadStore = (*Store)(nil)

// LikeStats implements port.ReadStore.
func (s *Store) LikeStats(ctx context.Context, userID string, window int) (int, int, error) {
	var row struct{ Total, Likes int }
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT count(*)::int AS total, count(*) FILTER (WHERE action IN ('LIKE', 'SUPER_LIKE'))::int AS likes
		FROM (SELECT action FROM swipes WHERE swiper_id = ? ORDER BY created_at DESC LIMIT ?) recent`,
		userID, window).Scan(&row).Error
	return row.Total, row.Likes, err
}

// SwipersSince implements port.ReadStore.
func (s *Store) SwipersSince(ctx context.Context, since time.Time) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT DISTINCT swiper_id FROM swipes WHERE created_at > ?`, since).Scan(&out).Error
	return out, err
}

// Action implements port.ReadStore.
func (s *Store) Action(ctx context.Context, swiperID, targetID string) (string, bool, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT action FROM swipes WHERE swiper_id = ? AND target_id = ? LIMIT 1`, swiperID, targetID).
		Scan(&out).Error
	if err != nil || len(out) == 0 {
		return "", false, err
	}
	return out[0], true, nil
}
