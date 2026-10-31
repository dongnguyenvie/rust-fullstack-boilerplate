// Package storage implements the discovery module's persistence with GORM: the deck and Top Picks
// queries, Boosts and the daily sets.
package storage

import (
	"context"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"

	"api/common/ids"
	"api/internal/enum"
	"api/module/discovery/biz"
	"api/module/discovery/model"
	"api/module/discovery/port"
)

// Store implements every store interface of biz.
type Store struct{ db *gorm.DB }

var (
	_ biz.DeckStore      = (*Store)(nil)
	_ biz.BoostStore     = (*Store)(nil)
	_ biz.TopPicksStore  = (*Store)(nil)
	_ biz.IncognitoStore = (*Store)(nil)
)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// conn is the transaction ctx carries, or the pool.
func (s *Store) conn(ctx context.Context) *gorm.DB {
	if tx, ok := port.TxFrom(ctx); ok {
		return tx.WithContext(ctx)
	}
	return s.db.WithContext(ctx)
}

// jsonStrings scans a JSON array of strings (select arrays with to_json).
type jsonStrings []string

// Value implements driver.Valuer. GORM's schema parser rejects a slice field
// without a Valuer ("unsupported data type"), so the Scanner alone is not enough.
func (j jsonStrings) Value() (driver.Value, error) {
	if j == nil {
		return "[]", nil // never nil: GORM calls Value on a zero field to infer the column type
	}
	b, err := json.Marshal([]string(j))
	return string(b), err
}

// Scan implements sql.Scanner.
func (j *jsonStrings) Scan(src any) error {
	var raw []byte
	switch v := src.(type) {
	case nil:
		*j = nil
		return nil
	case []byte:
		raw = v
	case string:
		raw = []byte(v)
	default:
		return fmt.Errorf("jsonStrings: unsupported %T", src)
	}
	return json.Unmarshal(raw, (*[]string)(j))
}

type viewerRow struct {
	Status         string
	Lat, Lng       *float64
	Gender         *string
	InterestedIn   jsonStrings
	Birthday       *time.Time
	TimeZone       string
	MaxDistanceKm  *int
	AgeMin, AgeMax *int
	WidenWhenEmpty *bool
	Interests      jsonStrings
	LookingFor     *string
	PassportLat    *float64
	PassportLng    *float64
}

// Viewer implements biz.ViewerStore.
func (s *Store) Viewer(ctx context.Context, userID string) (*biz.ViewerRow, error) {
	var rows []viewerRow
	err := s.conn(ctx).Raw(`
		SELECT u.status, u.lat, u.lng, u.gender, to_json(u.interested_in) AS interested_in, u.birthday,
			u.time_zone, ds.max_distance_km, ds.age_min, ds.age_max, ds.widen_when_empty,
			COALESCE(to_json(pr.interests), '[]'::json) AS interests, pr.looking_for,
			pp.lat AS passport_lat, pp.lng AS passport_lng
		FROM users u
		LEFT JOIN discovery_preferences ds ON ds.user_id = u.id
		LEFT JOIN profiles pr ON pr.user_id = u.id
		LEFT JOIN passports pp ON pp.user_id = u.id
		WHERE u.id = ?`, userID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	r := rows[0]
	return &biz.ViewerRow{
		Status: enum.MemberStatus(r.Status), Lat: r.Lat, Lng: r.Lng, Gender: r.Gender,
		InterestedIn: r.InterestedIn, Birthday: r.Birthday, TimeZone: r.TimeZone,
		MaxDistanceKm: r.MaxDistanceKm, AgeMin: r.AgeMin, AgeMax: r.AgeMax, WidenWhenEmpty: r.WidenWhenEmpty,
		Interests: r.Interests, LookingFor: r.LookingFor, PassportLat: r.PassportLat, PassportLng: r.PassportLng,
	}, nil
}

type deckRow struct {
	ID         string
	DistanceKm float64
	Boosted    bool
	BoostRank  int
}

// Deck implements biz.DeckStore.
func (s *Store) Deck(ctx context.Context, q biz.DeckQuery) ([]biz.DeckRow, error) {
	sql := deckQuery(q)
	var rows []deckRow
	if err := s.conn(ctx).Raw(sql.String(), sql.args...).Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.DeckRow, len(rows))
	for i, r := range rows {
		out[i] = biz.DeckRow(r)
	}
	return out, nil
}

// RecordBoostViews implements biz.DeckStore.
func (s *Store) RecordBoostViews(ctx context.Context, userIDs []string) error {
	return s.conn(ctx).Exec(`
		UPDATE boosts SET views = views + 1
		WHERE user_id = ANY(?::uuid[]) AND starts_at <= now() AND ends_at > now()`, pgArray(userIDs)).Error
}

// IncognitoHidden implements biz.IncognitoStore.
func (s *Store) IncognitoHidden(ctx context.Context, viewerID string) ([]string, error) {
	var out []string
	err := s.conn(ctx).Raw(`
		SELECT p.user_id FROM profiles p
		WHERE p.incognito
			AND p.user_id <> ?::uuid
			AND NOT EXISTS (
				SELECT 1 FROM swipes s
				WHERE s.swiper_id = p.user_id AND s.target_id = ?::uuid AND s.action IN ('LIKE', 'SUPER_LIKE')
			)`, viewerID, viewerID).Scan(&out).Error
	return out, err
}

// BoostMember implements biz.BoostStore.
func (s *Store) BoostMember(ctx context.Context, userID string) (*biz.BoostMember, error) {
	var rows []struct {
		Status   string
		TimeZone string
	}
	err := s.conn(ctx).Raw(`SELECT status, time_zone FROM users WHERE id = ?`, userID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	return &biz.BoostMember{Status: enum.MemberStatus(rows[0].Status), TimeZone: rows[0].TimeZone}, nil
}

// CountPlanBoosts implements biz.BoostStore.
func (s *Store) CountPlanBoosts(ctx context.Context, userID, period string) (int, error) {
	var n int64
	err := s.conn(ctx).Model(&model.Boost{}).
		Where("user_id = ? AND source = ? AND period = ?", userID, string(enum.BoostSourcePlan), period).
		Count(&n).Error
	return int(n), err
}

// RunningBoost implements biz.BoostStore.
func (s *Store) RunningBoost(ctx context.Context, userID string, now time.Time) (*model.Boost, error) {
	return first[model.Boost](s.conn(ctx).
		Where("user_id = ? AND starts_at <= ? AND ends_at > ?", userID, now, now).Order("starts_at desc"))
}

// PendingSummary implements biz.BoostStore.
func (s *Store) PendingSummary(ctx context.Context, userID string, now time.Time) (*model.Boost, error) {
	return first[model.Boost](s.conn(ctx).
		Where("user_id = ? AND ends_at <= ? AND summary_seen_at IS NULL", userID, now).Order("ends_at desc"))
}

// LikesDuring implements biz.BoostStore.
func (s *Store) LikesDuring(ctx context.Context, userID string, from, to time.Time) (int, error) {
	var n int64
	err := s.conn(ctx).Table("swipes").
		Where("target_id = ? AND action IN ('LIKE', 'SUPER_LIKE') AND created_at >= ? AND created_at < ?", userID, from, to).
		Count(&n).Error
	return int(n), err
}

// InBoostLock implements biz.BoostStore.
func (s *Store) InBoostLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec(`SELECT pg_advisory_xact_lock(hashtext(?))`, "boost:"+userID).Error; err != nil {
			return err
		}
		return fn(port.WithTx(ctx, tx))
	})
}

// CreateBoost implements biz.BoostStore.
func (s *Store) CreateBoost(ctx context.Context, b model.Boost) error {
	b.ID, b.CreatedAt = ids.New(), b.StartsAt
	return s.conn(ctx).Create(&b).Error
}

// DismissSummary implements biz.BoostStore.
func (s *Store) DismissSummary(ctx context.Context, userID, boostID string, now time.Time) error {
	if !ids.Valid(boostID) {
		return nil
	}
	return s.conn(ctx).Model(&model.Boost{}).
		Where("id = ? AND user_id = ? AND summary_seen_at IS NULL AND ends_at <= ?", boostID, userID, now).
		Update("summary_seen_at", now).Error
}

// PurgeBoosts implements biz.BoostStore.
func (s *Store) PurgeBoosts(ctx context.Context, userID string) error {
	return s.conn(ctx).Where("user_id = ?", userID).Delete(&model.Boost{}).Error
}

type topPickRow struct {
	ID    string
	Score float64
}

// TopPicks implements biz.TopPicksStore.
func (s *Store) TopPicks(ctx context.Context, q biz.TopPicksQuery) ([]biz.TopPickRow, error) {
	sql := topPicksQuery(q)
	var rows []topPickRow
	if err := s.conn(ctx).Raw(sql.String(), sql.args...).Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.TopPickRow, len(rows))
	for i, r := range rows {
		out[i] = biz.TopPickRow(r)
	}
	return out, nil
}

// ActiveViewers implements biz.TopPicksStore.
func (s *Store) ActiveViewers(ctx context.Context, since time.Time, after string, limit int) ([]string, error) {
	q := s.conn(ctx).Table("users").Select("id").
		Where("status = ? AND deleted_at IS NULL AND onboarding_completed_at IS NOT NULL AND lat IS NOT NULL AND last_active_at >= ?",
			string(enum.MemberStatusActive), since)
	if after != "" {
		q = q.Where("id > ?", after)
	}
	var out []string
	err := q.Order("id asc").Limit(limit).Scan(&out).Error
	return out, err
}

// ReplaceTopPicks implements biz.TopPicksStore.
func (s *Store) ReplaceTopPicks(ctx context.Context, viewerID string, picks []model.TopPick) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("viewer_id = ?", viewerID).Delete(&model.TopPick{}).Error; err != nil {
			return err
		}
		if len(picks) == 0 {
			return nil
		}
		return tx.Create(&picks).Error
	})
}

// DeleteExpiredTopPicks implements biz.TopPicksStore.
func (s *Store) DeleteExpiredTopPicks(ctx context.Context, now time.Time) error {
	return s.conn(ctx).Where("expires_at < ?", now).Delete(&model.TopPick{}).Error
}

// LiveTopPicks implements biz.TopPicksStore.
func (s *Store) LiveTopPicks(ctx context.Context, viewerID string, now time.Time) ([]model.TopPick, error) {
	var rows []model.TopPick
	err := s.conn(ctx).Where("viewer_id = ? AND expires_at > ?", viewerID, now).Order("rank asc").Find(&rows).Error
	return rows, err
}

// StillListed implements biz.TopPicksStore.
func (s *Store) StillListed(ctx context.Context, userIDs []string, minPhotos int) (map[string]bool, error) {
	var found []string
	err := s.conn(ctx).Raw(`
		SELECT u.id FROM users u
		WHERE u.id = ANY(?::uuid[]) AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
			AND (
				SELECT count(*) FROM photos p
				WHERE p.user_id = u.id AND p.deleted_at IS NULL AND p.moderation_status = 'APPROVED'
			) >= ?`, pgArray(userIDs), minPhotos).Scan(&found).Error
	if err != nil {
		return nil, err
	}
	out := make(map[string]bool, len(found))
	for _, id := range found {
		out[id] = true
	}
	return out, nil
}

// PurgeTopPicks implements biz.TopPicksStore.
func (s *Store) PurgeTopPicks(ctx context.Context, userID string) error {
	return s.conn(ctx).Where("viewer_id = ? OR candidate_id = ?", userID, userID).Delete(&model.TopPick{}).Error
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
