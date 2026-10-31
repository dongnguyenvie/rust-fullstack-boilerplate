package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/common/ids"
	adminport "api/module/admin/port"
	"api/module/swipes/biz"
	"api/module/swipes/model"
)

var (
	_ biz.SwipeStore        = (*Store)(nil)
	_ biz.SentLikesStore    = (*Store)(nil)
	_ biz.DeckStore         = (*Store)(nil)
	_ biz.MetricsStore      = (*Store)(nil)
	_ biz.SectionStore      = (*Store)(nil)
	_ biz.OnUserPurgedStore = (*Store)(nil)
)

// FindSwipe implements biz.SwipeStore.
func (s *Store) FindSwipe(ctx context.Context, swiperID, targetID string) (*model.Swipe, error) {
	return dbtx.First[model.Swipe](dbtx.Conn(ctx, s.db).Where("swiper_id = ? AND target_id = ?", swiperID, targetID))
}

// LikedBy implements biz.SwipeStore.
func (s *Store) LikedBy(ctx context.Context, swiperID, targetID string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Swipe{}).
		Where("swiper_id = ? AND target_id = ? AND action IN ('LIKE', 'SUPER_LIKE')", swiperID, targetID).
		Limit(1).Count(&n).Error
	return n > 0, err
}

// CreateSwipe implements biz.SwipeStore.
func (s *Store) CreateSwipe(ctx context.Context, row *model.Swipe) error {
	row.ID = ids.New()
	err := dbtx.Conn(ctx, s.db).Create(row).Error
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return biz.ErrSwipeExists
	}
	return err
}

// Sent implements biz.LimiterStore.
func (s *Store) Sent(ctx context.Context, swiperID string, actions []string, since time.Time) (biz.Window, error) {
	var rows []struct {
		Used   int
		Oldest *time.Time
	}
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT count(*)::int AS used, min(created_at) AS oldest FROM swipes
		WHERE swiper_id = ? AND action = ANY(?::text[]) AND created_at > ?`,
		swiperID, pgArray(actions), since).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return biz.Window{}, err
	}
	return biz.Window{Used: rows[0].Used, Oldest: rows[0].Oldest}, nil
}

// PlanSuperLikes implements biz.LimiterStore.
func (s *Store) PlanSuperLikes(ctx context.Context, swiperID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Swipe{}).
		Where("swiper_id = ? AND action = 'SUPER_LIKE' AND super_like_source = 'PLAN' AND created_at >= ?", swiperID, since).
		Count(&n).Error
	return int(n), err
}

// LastSwipe implements biz.LimiterStore.
func (s *Store) LastSwipe(ctx context.Context, swiperID string) (*model.Swipe, error) {
	return dbtx.First[model.Swipe](dbtx.Conn(ctx, s.db).Where("swiper_id = ?", swiperID).Order("created_at desc, id desc"))
}

// Swiped implements biz.DeckStore: the most recent model.DeckExcludeCap targets, a bounded window
// instead of the member's whole history.
func (s *Store) Swiped(ctx context.Context, viewerID string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Swipe{}).Where("swiper_id = ?", viewerID).
		Order("created_at DESC").Limit(model.DeckExcludeCap).Pluck("target_id", &out).Error
	return out, err
}

// UnswipedSenders implements biz.DeckStore.
func (s *Store) UnswipedSenders(ctx context.Context, viewerID string, actions []string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT s.swiper_id FROM swipes s
		WHERE s.target_id = ?::uuid
			AND s.action = ANY(?::text[])
			AND NOT EXISTS (SELECT 1 FROM swipes back WHERE back.swiper_id = ?::uuid AND back.target_id = s.swiper_id)
		ORDER BY s.created_at DESC`, viewerID, pgArray(actions), viewerID).Scan(&out).Error
	return out, err
}

// SentLikes implements biz.SentLikesStore: the member's own likes, newest first; the use case
// leaves out members who are no longer ACTIVE and pairs that matched.
func (s *Store) SentLikes(ctx context.Context, swiperID string, since time.Time, limit int) ([]biz.SentLikeRow, error) {
	var rows []biz.SentLikeRow
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT s.target_id, s.action, s.created_at
		FROM swipes s
		WHERE s.swiper_id = ?::uuid AND s.action IN ('LIKE', 'SUPER_LIKE') AND s.created_at >= ?
		ORDER BY s.created_at DESC, s.target_id DESC
		LIMIT ?`, swiperID, since, limit).Scan(&rows).Error
	return rows, err
}

// Purge implements biz.OnUserPurgedStore: ACC-61 removes swipes sent and received.
func (s *Store) Purge(ctx context.Context, userID string) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		if err := db.Where("swiper_id = ? OR target_id = ?", userID, userID).Delete(&model.Swipe{}).Error; err != nil {
			return err
		}
		return db.Where("swiper_id = ? OR target_id = ?", userID, userID).Delete(&model.SwipeRewind{}).Error
	})
}

// SwipesBySwiper implements biz.MetricsStore.
func (s *Store) SwipesBySwiper(ctx context.Context, day adminport.MetricDay) ([]biz.SwiperCount, error) {
	var rows []biz.SwiperCount
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT swiper_id, action, count(*)::int AS n FROM swipes
		WHERE created_at >= ? AND created_at < ?
		GROUP BY swiper_id, action`, day.Start, day.End).Scan(&rows).Error
	return rows, err
}

// Activity implements biz.SectionStore.
func (s *Store) Activity(ctx context.Context, userID string) (int, int, error) {
	var rows []struct {
		Swipes int
		Likes  int
	}
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT count(*)::int AS swipes, count(*) FILTER (WHERE action IN ('LIKE', 'SUPER_LIKE'))::int AS likes
		FROM swipes WHERE swiper_id = ?`, userID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return 0, 0, err
	}
	return rows[0].Swipes, rows[0].Likes, nil
}
