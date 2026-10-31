// Package storage implements the swipes module's persistence with GORM.
package storage

import (
	"context"
	"database/sql/driver"
	"errors"
	"strings"
	"time"

	"gorm.io/gorm"

	"api/common/ids"
	"api/internal/enum"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"
	"api/module/swipes/biz"
	"api/module/swipes/model"
)

// Store implements every store interface of biz.
type Store struct{ db *gorm.DB }

var (
	_ biz.Store      = (*Store)(nil)
	_ biz.AdminStore = (*Store)(nil)
)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// conn is the transaction ctx carries, or the pool.
func (s *Store) conn(ctx context.Context) *gorm.DB {
	if tx, ok := discoveryport.TxFrom(ctx); ok {
		return tx.WithContext(ctx)
	}
	return s.db.WithContext(ctx)
}

// pgArray passes a slice as one Postgres array parameter; cast it in SQL.
type pgArray []string

// Value implements driver.Valuer.
func (a pgArray) Value() (driver.Value, error) {
	quoted := make([]string, len(a))
	r := strings.NewReplacer(`\`, `\\`, `"`, `\"`)
	for i, v := range a {
		quoted[i] = `"` + r.Replace(v) + `"`
	}
	return "{" + strings.Join(quoted, ",") + "}", nil
}

type memberRow struct {
	Status        string
	HasLocation   bool
	TimeZone      string
	Onboarded     bool
	ApprovedPhoto int
}

// Member implements biz.Store.
func (s *Store) Member(ctx context.Context, userID string) (*biz.SwiperRow, error) {
	var rows []memberRow
	err := s.conn(ctx).Raw(`
		SELECT u.status, (u.lat IS NOT NULL AND u.lng IS NOT NULL) AS has_location, u.time_zone,
			(u.onboarding_completed_at IS NOT NULL) AS onboarded,
			(SELECT count(*) FROM photos p
				WHERE p.user_id = u.id AND p.deleted_at IS NULL AND p.moderation_status = 'APPROVED')::int AS approved_photo
		FROM users u WHERE u.id = ?`, userID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	r := rows[0]
	return &biz.SwiperRow{
		Status: enum.MemberStatus(r.Status), HasLocation: r.HasLocation, TimeZone: r.TimeZone,
		Onboarded: r.Onboarded, ApprovedPhoto: r.ApprovedPhoto,
	}, nil
}

// FindSwipe implements biz.Store.
func (s *Store) FindSwipe(ctx context.Context, swiperID, targetID string) (*model.Swipe, error) {
	return first[model.Swipe](s.conn(ctx).Where("swiper_id = ? AND target_id = ?", swiperID, targetID))
}

// LikedBy implements biz.Store.
func (s *Store) LikedBy(ctx context.Context, swiperID, targetID string) (bool, error) {
	var n int64
	err := s.conn(ctx).Model(&model.Swipe{}).
		Where("swiper_id = ? AND target_id = ? AND action IN ('LIKE', 'SUPER_LIKE')", swiperID, targetID).
		Limit(1).Count(&n).Error
	return n > 0, err
}

// InSwiperLock implements biz.Store: the advisory lock serialises a member's swipes and rewinds,
// so "the last swipe" and the allowance counts are well defined (DIS-52).
func (s *Store) InSwiperLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec(`SELECT pg_advisory_xact_lock(hashtext(?))`, "swipes:"+userID).Error; err != nil {
			return err
		}
		return fn(discoveryport.WithTx(ctx, tx))
	})
}

// CreateSwipe implements biz.Store.
func (s *Store) CreateSwipe(ctx context.Context, row *model.Swipe) error {
	row.ID = ids.New()
	err := s.conn(ctx).Create(row).Error
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return biz.ErrSwipeExists
	}
	return err
}

// Sent implements biz.Store.
func (s *Store) Sent(ctx context.Context, swiperID string, actions []string, since time.Time) (biz.Window, error) {
	var rows []struct {
		Used   int
		Oldest *time.Time
	}
	err := s.conn(ctx).Raw(`
		SELECT count(*)::int AS used, min(created_at) AS oldest FROM swipes
		WHERE swiper_id = ? AND action = ANY(?::text[]) AND created_at > ?`,
		swiperID, pgArray(actions), since).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return biz.Window{}, err
	}
	return biz.Window{Used: rows[0].Used, Oldest: rows[0].Oldest}, nil
}

// PlanSuperLikes implements biz.Store.
func (s *Store) PlanSuperLikes(ctx context.Context, swiperID string, since time.Time) (int, error) {
	var n int64
	err := s.conn(ctx).Model(&model.Swipe{}).
		Where("swiper_id = ? AND action = 'SUPER_LIKE' AND super_like_source = 'PLAN' AND created_at >= ?", swiperID, since).
		Count(&n).Error
	return int(n), err
}

// LastSwipe implements biz.Store.
func (s *Store) LastSwipe(ctx context.Context, swiperID string) (*model.Swipe, error) {
	return first[model.Swipe](s.conn(ctx).Where("swiper_id = ?", swiperID).Order("created_at desc, id desc"))
}

// LastRewindAt implements biz.Store.
func (s *Store) LastRewindAt(ctx context.Context, swiperID string) (*time.Time, error) {
	r, err := first[model.SwipeRewind](s.conn(ctx).Where("swiper_id = ?", swiperID).Order("undone_at desc"))
	if err != nil || r == nil {
		return nil, err
	}
	return &r.UndoneAt, nil
}

// Rewind implements biz.Store: the swipe is deleted and remembered as undone.
func (s *Store) Rewind(ctx context.Context, row *model.Swipe, undoneAt time.Time) error {
	db := s.conn(ctx)
	if err := db.Delete(&model.Swipe{}, "id = ?", row.ID).Error; err != nil {
		return err
	}
	return db.Create(&model.SwipeRewind{
		ID: ids.New(), SwipeID: row.ID, SwiperID: row.SwiperID, TargetID: row.TargetID, Action: row.Action,
		SwipedAt: row.CreatedAt, UndoneAt: undoneAt, CreatedAt: undoneAt,
	}).Error
}

// Swiped implements biz.Store.
func (s *Store) Swiped(ctx context.Context, viewerID string) ([]string, error) {
	var out []string
	err := s.conn(ctx).Model(&model.Swipe{}).Where("swiper_id = ?", viewerID).Pluck("target_id", &out).Error
	return out, err
}

// UnswipedSenders implements biz.Store.
func (s *Store) UnswipedSenders(ctx context.Context, viewerID string, actions []string) ([]string, error) {
	var out []string
	err := s.conn(ctx).Raw(`
		SELECT s.swiper_id FROM swipes s
		WHERE s.target_id = ?::uuid
			AND s.action = ANY(?::text[])
			AND NOT EXISTS (SELECT 1 FROM swipes back WHERE back.swiper_id = ?::uuid AND back.target_id = s.swiper_id)
		ORDER BY s.created_at DESC`, viewerID, pgArray(actions), viewerID).Scan(&out).Error
	return out, err
}

// SentLikes implements biz.Store.
func (s *Store) SentLikes(ctx context.Context, swiperID string, since time.Time, limit int) ([]biz.SentLikeRow, error) {
	var rows []biz.SentLikeRow
	err := s.conn(ctx).Raw(`
		SELECT s.target_id, s.action, s.created_at
		FROM swipes s
		JOIN users u ON u.id = s.target_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
		WHERE s.swiper_id = ?::uuid
			AND s.action IN ('LIKE', 'SUPER_LIKE')
			AND s.created_at >= ?
			AND NOT EXISTS (
				SELECT 1 FROM matches m
				WHERE m.user_low_id = LEAST(s.target_id, ?::uuid) AND m.user_high_id = GREATEST(s.target_id, ?::uuid)
			)
		ORDER BY s.created_at DESC, s.target_id DESC
		LIMIT ?`, swiperID, since, swiperID, swiperID, limit).Scan(&rows).Error
	return rows, err
}

// Purge implements biz.Store: ACC-61 removes swipes sent and received.
func (s *Store) Purge(ctx context.Context, userID string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("swiper_id = ? OR target_id = ?", userID, userID).Delete(&model.Swipe{}).Error; err != nil {
			return err
		}
		return tx.Where("swiper_id = ? OR target_id = ?", userID, userID).Delete(&model.SwipeRewind{}).Error
	})
}

// SwipesByAction implements biz.AdminStore.
func (s *Store) SwipesByAction(ctx context.Context, day adminport.MetricDay) (map[string]int, error) {
	var rows []struct {
		Action string
		Value  int
	}
	err := s.conn(ctx).Raw(`
		SELECT s.action, count(*)::int AS value
		FROM swipes s
		WHERE s.created_at >= ? AND s.created_at < ?
			AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = s.swiper_id AND d.is_demo)
		GROUP BY s.action`, day.Start, day.End).Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	out := make(map[string]int, len(rows))
	for _, r := range rows {
		out[r.Action] = r.Value
	}
	return out, nil
}

// Activity implements biz.AdminStore.
func (s *Store) Activity(ctx context.Context, userID string) (int, int, error) {
	var rows []struct {
		Swipes int
		Likes  int
	}
	err := s.conn(ctx).Raw(`
		SELECT count(*)::int AS swipes, count(*) FILTER (WHERE action IN ('LIKE', 'SUPER_LIKE'))::int AS likes
		FROM swipes WHERE swiper_id = ?`, userID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return 0, 0, err
	}
	return rows[0].Swipes, rows[0].Likes, nil
}

func first[T any](q *gorm.DB) (*T, error) {
	var row T
	err := q.Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}
