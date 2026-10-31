package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/matches/model"
)

// LockPair takes the pair advisory lock on the transaction's connection (MAT-3).
func (s *Store) LockPair(ctx context.Context, low, high string) error {
	return dbtx.Conn(ctx, s.db).Exec(`SELECT pg_advisory_xact_lock(hashtextextended(?, 0))`, "match:"+low+":"+high).Error
}

// InsertMatch inserts unless the pair exists; nil when it existed.
func (s *Store) InsertMatch(ctx context.Context, m model.Match) (*model.Match, error) {
	m.ID = ids.New()
	res := dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{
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

// FindPair is the pair's match, active or ended, or nil.
func (s *Store) FindPair(ctx context.Context, low, high string) (*model.Match, error) {
	return dbtx.First[model.Match](dbtx.Conn(ctx, s.db).Where("user_low_id = ? AND user_high_id = ?", low, high))
}

// Find is one match, or nil.
func (s *Store) Find(ctx context.Context, id string) (*model.Match, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.Match](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ActiveFor is an active match the viewer is in, or nil.
func (s *Store) ActiveFor(ctx context.Context, viewerID, matchID string) (*model.Match, error) {
	if !ids.Valid(matchID) {
		return nil, nil
	}
	return dbtx.First[model.Match](dbtx.Conn(ctx, s.db).
		Where("id = ? AND unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", matchID, viewerID, viewerID))
}

// Unseen are the viewer's unseen active matches, newest first.
func (s *Store) Unseen(ctx context.Context, viewerID string, limit int) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).
		Where("unmatched_at IS NULL AND ((user_low_id = ? AND seen_by_low_at IS NULL) OR (user_high_id = ? AND seen_by_high_at IS NULL))", viewerID, viewerID).
		Order("created_at desc, id desc").Limit(limit).Find(&rows).Error
	return rows, err
}

// MarkSeen sets the viewer's seen timestamp on the first call; later calls keep it.
func (s *Store) MarkSeen(ctx context.Context, m model.Match, viewerID string, now time.Time) error {
	col := "seen_by_high_at"
	if m.UserLowID == viewerID {
		col = "seen_by_low_at"
	}
	return dbtx.Conn(ctx, s.db).Model(&model.Match{}).Where("id = ? AND "+col+" IS NULL", m.ID).
		Updates(map[string]any{col: now, "updated_at": now}).Error
}

// List pages the viewer's active matches, newest first, after the keyset (zero = start).
func (s *Store) List(ctx context.Context, viewerID string, afterAt time.Time, afterID string, limit int) ([]model.Match, error) {
	q := dbtx.Conn(ctx, s.db).Where("unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", viewerID, viewerID)
	if afterID != "" {
		q = q.Where("(created_at < ? OR (created_at = ? AND id < ?))", afterAt, afterAt, afterID)
	}
	var rows []model.Match
	err := q.Order("created_at desc, id desc").Limit(limit).Find(&rows).Error
	return rows, err
}

// End ends the match if still active (and still due when dueBy is set); false when not.
func (s *Store) End(ctx context.Context, id string, reason model.EndedReason, endedBy *string, now time.Time, dueBy *time.Time) (bool, error) {
	q := dbtx.Conn(ctx, s.db).Model(&model.Match{}).Where("id = ? AND unmatched_at IS NULL", id)
	if dueBy != nil {
		q = q.Where("expires_at <= ?", *dueBy)
	}
	res := q.Updates(map[string]any{
		"unmatched_at": now, "unmatched_by_id": endedBy, "ended_reason": string(reason), "updated_at": now,
	})
	return res.RowsAffected > 0, res.Error
}

// ActiveOf are the member's active matches.
func (s *Store) ActiveOf(ctx context.Context, userID string) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", userID, userID).Find(&rows).Error
	return rows, err
}

// ActiveBetween is the pair's active match, or nil.
func (s *Store) ActiveBetween(ctx context.Context, low, high string) (*model.Match, error) {
	return dbtx.First[model.Match](dbtx.Conn(ctx, s.db).Where("user_low_id = ? AND user_high_id = ? AND unmatched_at IS NULL", low, high))
}

// ClearExpiry keeps the match for good (MAT-61).
func (s *Store) ClearExpiry(ctx context.Context, matchID string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Match{}).Where("id = ? AND expires_at IS NOT NULL", matchID).
		Updates(map[string]any{"expires_at": nil, "updated_at": time.Now().UTC()}).Error
}

// Extend applies MAT-64 if still allowed; false when not.
func (s *Store) Extend(ctx context.Context, id, by string, expiresAt, now time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Match{}).
		Where("id = ? AND unmatched_at IS NULL AND extended_at IS NULL AND expires_at > ?", id, now).
		Updates(map[string]any{"expires_at": expiresAt, "extended_at": now, "extended_by_id": by, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// Due are active matches whose expiry passed, oldest expiry first.
func (s *Store) Due(ctx context.Context, now time.Time, limit int) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("unmatched_at IS NULL AND expires_at <= ?", now).
		Order("expires_at asc").Limit(limit).Find(&rows).Error
	return rows, err
}

// Partners is everyone the viewer ever matched (DIS-3, MAT-6).
func (s *Store) Partners(ctx context.Context, viewerID string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT CASE WHEN user_low_id = ? THEN user_high_id ELSE user_low_id END
		FROM matches WHERE user_low_id = ? OR user_high_id = ?`, viewerID, viewerID, viewerID).Scan(&out).Error
	return out, err
}

// EndedSince lists the member's matches that ended after since, newest end first.
func (s *Store) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("(user_low_id = ? OR user_high_id = ?) AND unmatched_at > ?", userID, userID, since).
		Order("unmatched_at desc").Limit(limit).Find(&rows).Error
	return rows, err
}

// CreatedBetween are the pairs of the matches made in [start, end).
func (s *Store) CreatedBetween(ctx context.Context, start, end time.Time) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Select("id", "user_low_id", "user_high_id").
		Where("created_at >= ? AND created_at < ?", start, end).Find(&rows).Error
	return rows, err
}

// MatchCount counts the member's matches, active or ended.
func (s *Store) MatchCount(ctx context.Context, userID string) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Match{}).Where("user_low_id = ? OR user_high_id = ?", userID, userID).Count(&n).Error
	return int(n), err
}

// AllOf is every match of the member, active or ended, oldest first.
func (s *Store) AllOf(ctx context.Context, userID string) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("user_low_id = ? OR user_high_id = ?", userID, userID).
		Order("created_at ASC").Find(&rows).Error
	return rows, err
}
