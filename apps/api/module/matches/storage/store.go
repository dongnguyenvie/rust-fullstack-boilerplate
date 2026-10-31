// Package storage implements the matches module's persistence with GORM.
package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/ids"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"
	"api/module/matches/biz"
	"api/module/matches/model"
)

// Store implements every store interface of biz.
type Store struct{ db *gorm.DB }

var (
	_ biz.Store      = (*Store)(nil)
	_ biz.AdminStore = (*Store)(nil)
)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// conn is the transaction ctx carries (the swipe insert), or the pool.
func (s *Store) conn(ctx context.Context) *gorm.DB {
	if tx, ok := discoveryport.TxFrom(ctx); ok {
		return tx.WithContext(ctx)
	}
	return s.db.WithContext(ctx)
}

// LockPair implements biz.Store.
func (s *Store) LockPair(ctx context.Context, low, high string) error {
	return s.conn(ctx).Exec(`SELECT pg_advisory_xact_lock(hashtextextended(?, 0))`, "match:"+low+":"+high).Error
}

// ReverseLike implements biz.Store.
func (s *Store) ReverseLike(ctx context.Context, swiperID, targetID string) (bool, bool, error) {
	var rows []struct{ IsSuper bool }
	err := s.conn(ctx).Raw(`
		SELECT (action = 'SUPER_LIKE') AS is_super FROM swipes
		WHERE swiper_id = ? AND target_id = ? AND action IN ('LIKE', 'SUPER_LIKE')
		LIMIT 1`, swiperID, targetID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return false, false, err
	}
	return true, rows[0].IsSuper, nil
}

// InsertMatch implements biz.Store.
func (s *Store) InsertMatch(ctx context.Context, m model.Match) (*model.Match, error) {
	m.ID = ids.New()
	res := s.conn(ctx).Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "user_low_id"}, {Name: "user_high_id"}}, DoNothing: true,
	}).Create(&m)
	if res.Error != nil {
		return nil, res.Error
	}
	if res.RowsAffected == 0 {
		return nil, nil
	}
	return &m, nil
}

// FindPair implements biz.Store.
func (s *Store) FindPair(ctx context.Context, low, high string) (*model.Match, error) {
	return first[model.Match](s.conn(ctx).Where("user_low_id = ? AND user_high_id = ?", low, high))
}

// Find implements biz.Store.
func (s *Store) Find(ctx context.Context, id string) (*model.Match, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return first[model.Match](s.conn(ctx).Where("id = ?", id))
}

// ActiveFor implements biz.Store.
func (s *Store) ActiveFor(ctx context.Context, viewerID, matchID string) (*model.Match, error) {
	if !ids.Valid(matchID) {
		return nil, nil
	}
	return first[model.Match](s.conn(ctx).
		Where("id = ? AND unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", matchID, viewerID, viewerID))
}

// Unseen implements biz.Store.
func (s *Store) Unseen(ctx context.Context, viewerID string, limit int) ([]model.Match, error) {
	var rows []model.Match
	err := s.conn(ctx).
		Where("unmatched_at IS NULL AND ((user_low_id = ? AND seen_by_low_at IS NULL) OR (user_high_id = ? AND seen_by_high_at IS NULL))", viewerID, viewerID).
		Order("created_at desc, id desc").Limit(limit).Find(&rows).Error
	return rows, err
}

// MarkSeen implements biz.Store: the first call sets the viewer's timestamp, later calls keep it.
func (s *Store) MarkSeen(ctx context.Context, m model.Match, viewerID string, now time.Time) error {
	col := "seen_by_high_at"
	if m.UserLowID == viewerID {
		col = "seen_by_low_at"
	}
	return s.conn(ctx).Model(&model.Match{}).Where("id = ? AND "+col+" IS NULL", m.ID).
		Updates(map[string]any{col: now, "updated_at": now}).Error
}

// List implements biz.Store.
func (s *Store) List(ctx context.Context, viewerID string, afterAt time.Time, afterID string, limit int) ([]model.Match, error) {
	q := s.conn(ctx).Where("unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", viewerID, viewerID)
	if afterID != "" {
		q = q.Where("(created_at < ? OR (created_at = ? AND id < ?))", afterAt, afterAt, afterID)
	}
	var rows []model.Match
	err := q.Order("created_at desc, id desc").Limit(limit).Find(&rows).Error
	return rows, err
}

// End implements biz.Store.
func (s *Store) End(ctx context.Context, id string, reason model.EndedReason, endedBy *string, now time.Time, dueBy *time.Time) (bool, error) {
	q := s.conn(ctx).Model(&model.Match{}).Where("id = ? AND unmatched_at IS NULL", id)
	if dueBy != nil {
		q = q.Where("expires_at <= ?", *dueBy)
	}
	res := q.Updates(map[string]any{
		"unmatched_at": now, "unmatched_by_id": endedBy, "ended_reason": string(reason), "updated_at": now,
	})
	return res.RowsAffected > 0, res.Error
}

// ActiveOf implements biz.Store.
func (s *Store) ActiveOf(ctx context.Context, userID string) ([]model.Match, error) {
	var rows []model.Match
	err := s.conn(ctx).Where("unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", userID, userID).Find(&rows).Error
	return rows, err
}

// ActiveBetween implements biz.Store.
func (s *Store) ActiveBetween(ctx context.Context, low, high string) (*model.Match, error) {
	return first[model.Match](s.conn(ctx).Where("user_low_id = ? AND user_high_id = ? AND unmatched_at IS NULL", low, high))
}

// ClearExpiry implements biz.Store.
func (s *Store) ClearExpiry(ctx context.Context, matchID string) error {
	return s.conn(ctx).Model(&model.Match{}).Where("id = ? AND expires_at IS NOT NULL", matchID).
		Updates(map[string]any{"expires_at": nil, "updated_at": time.Now().UTC()}).Error
}

// Extend implements biz.Store.
func (s *Store) Extend(ctx context.Context, id, by string, expiresAt, now time.Time) (bool, error) {
	res := s.conn(ctx).Model(&model.Match{}).
		Where("id = ? AND unmatched_at IS NULL AND extended_at IS NULL AND expires_at > ?", id, now).
		Updates(map[string]any{"expires_at": expiresAt, "extended_at": now, "extended_by_id": by, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// HasMessage implements biz.Store.
func (s *Store) HasMessage(ctx context.Context, matchID string) (bool, error) {
	var n int64
	err := s.conn(ctx).Table("conversations").Where("match_id = ? AND last_message_id IS NOT NULL", matchID).
		Limit(1).Count(&n).Error
	return n > 0, err
}

// Due implements biz.Store.
func (s *Store) Due(ctx context.Context, now time.Time, limit int) ([]model.Match, error) {
	var rows []model.Match
	err := s.conn(ctx).Where("unmatched_at IS NULL AND expires_at <= ?", now).
		Order("expires_at asc").Limit(limit).Find(&rows).Error
	return rows, err
}

// Partners implements biz.Store.
func (s *Store) Partners(ctx context.Context, viewerID string) ([]string, error) {
	var out []string
	err := s.conn(ctx).Raw(`
		SELECT CASE WHEN user_low_id = ? THEN user_high_id ELSE user_low_id END
		FROM matches WHERE user_low_id = ? OR user_high_id = ?`, viewerID, viewerID, viewerID).Scan(&out).Error
	return out, err
}

// Likers implements biz.Store.
func (s *Store) Likers(ctx context.Context, viewerID string, limit int) ([]biz.LikerRow, error) {
	var rows []biz.LikerRow
	err := s.conn(ctx).Raw(`
		SELECT s.swiper_id, (s.action = 'SUPER_LIKE') AS is_super, s.is_priority, s.created_at AS liked_at
		FROM swipes s
		JOIN users u ON u.id = s.swiper_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
		WHERE s.target_id = ?::uuid
			AND s.action IN ('LIKE', 'SUPER_LIKE')
			AND NOT EXISTS (SELECT 1 FROM swipes mine WHERE mine.swiper_id = ?::uuid AND mine.target_id = s.swiper_id)
			AND NOT EXISTS (
				SELECT 1 FROM matches m
				WHERE m.user_low_id = LEAST(s.swiper_id, ?::uuid) AND m.user_high_id = GREATEST(s.swiper_id, ?::uuid)
			)
		ORDER BY (s.action = 'SUPER_LIKE') DESC, s.is_priority DESC, s.created_at DESC, s.swiper_id DESC
		LIMIT ?`, viewerID, viewerID, viewerID, viewerID, limit).Scan(&rows).Error
	return rows, err
}

// MatchesMade implements biz.AdminStore.
func (s *Store) MatchesMade(ctx context.Context, day adminport.MetricDay) (int, error) {
	var n int
	err := s.conn(ctx).Raw(`
		SELECT count(*)::int FROM matches m
		WHERE m.created_at >= ? AND m.created_at < ?
			AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id IN (m.user_low_id, m.user_high_id) AND d.is_demo)`,
		day.Start, day.End).Scan(&n).Error
	return n, err
}

// MatchCount implements biz.AdminStore.
func (s *Store) MatchCount(ctx context.Context, userID string) (int, error) {
	var n int64
	err := s.conn(ctx).Model(&model.Match{}).Where("user_low_id = ? OR user_high_id = ?", userID, userID).Count(&n).Error
	return int(n), err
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
