package storage

import (
	"context"
	"strings"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/users/biz"
	"api/module/users/model"
)

func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}

// SearchUsers implements biz.AdminDirectoryStore: one batch, newest first.
func (s *Store) SearchUsers(ctx context.Context, q biz.AdminUserQuery) ([]model.User, error) {
	db := dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("NOT is_demo")
	if q.Email != "" {
		db = db.Where("email = ?", q.Email)
	}
	if q.IDs != nil {
		db = db.Where("id IN ?", q.IDs)
	}
	if q.FirstNamePrefix != "" {
		prefix := escapeLike(q.FirstNamePrefix) + "%"
		if len(q.OrIDs) > 0 {
			db = db.Where("(first_name ILIKE ? OR id IN ?)", prefix, q.OrIDs)
		} else {
			db = db.Where("first_name ILIKE ?", prefix)
		}
	}
	switch q.Status {
	case "":
	case string(enum.MemberStatusDeleted):
		db = db.Where("(status = ? OR deleted_at IS NOT NULL)", q.Status)
	default:
		db = db.Where("status = ? AND deleted_at IS NULL", q.Status)
	}
	if q.AfterID != "" {
		db = db.Where("id < ?", q.AfterID)
	}
	var rows []model.User
	err := db.Order("id DESC").Limit(q.Limit).Find(&rows).Error
	return rows, err
}

// ActiveCounts implements biz.MemberMetricsStore.
func (s *Store) ActiveCounts(ctx context.Context, day adminport.MetricDay) (int64, int64, int64, error) {
	var active struct{ Dau, Wau, Mau int64 }
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT
		count(*) FILTER (WHERE last_active_at >= ?) AS dau,
		count(*) FILTER (WHERE last_active_at >= ?) AS wau,
		count(*) AS mau
		FROM users WHERE NOT is_demo AND last_active_at >= ?`,
		day.Start, day.Start.AddDate(0, 0, -6), day.Start.AddDate(0, 0, -29)).Scan(&active).Error
	return active.Dau, active.Wau, active.Mau, err
}

// DemoUserIDs implements biz.MemberMetricsStore.
func (s *Store) DemoUserIDs(ctx context.Context) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("is_demo").Pluck("id", &out).Error
	return out, err
}

// SignUpIDs implements biz.MemberMetricsStore.
func (s *Store) SignUpIDs(ctx context.Context, start, end time.Time) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.User{}).
		Where("NOT is_demo AND created_at >= ? AND created_at < ?", start, end).Pluck("id", &out).Error
	return out, err
}

// OnboardingCompletions implements biz.MemberMetricsStore.
func (s *Store) OnboardingCompletions(ctx context.Context, start, end time.Time) (int64, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.User{}).
		Where("NOT is_demo AND onboarding_completed_at >= ? AND onboarding_completed_at < ?", start, end).Count(&n).Error
	return n, err
}
