package storage

import (
	"context"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
	"api/module/moderation/port"
)

var _ port.UsersReadsStore = (*Store)(nil)

// FlaggedAmong implements port.UsersReadsStore.
func (s *Store) FlaggedAmong(ctx context.Context, ids []string) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Distinct("user_id").
		Where("user_id IN ? AND resolved_at IS NULL", ids).Pluck("user_id", &out).Error
	return out, err
}

// OpenReportedAmong implements port.UsersReadsStore.
func (s *Store) OpenReportedAmong(ctx context.Context, ids []string) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Distinct("reported_id").
		Where("reported_id IN ? AND status = ?", ids, enum.ReportStatusOpen).Pluck("reported_id", &out).Error
	return out, err
}
