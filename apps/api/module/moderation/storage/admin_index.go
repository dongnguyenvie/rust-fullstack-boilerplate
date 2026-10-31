package storage

import (
	"context"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
)

// ReportedUserOf implements biz.Store.
func (s *Store) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	r, err := dbtx.First[model.Report](dbtx.Conn(ctx, s.db).Select("id", "reported_id").Where("id = ?", reportID))
	if err != nil || r == nil {
		return "", false, err
	}
	return r.ReportedID, true, nil
}

// FlaggedUserIDs implements biz.Store.
func (s *Store) FlaggedUserIDs(ctx context.Context) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Distinct("user_id").Where("resolved_at IS NULL").Pluck("user_id", &out).Error
	return out, err
}

// OpenReportedUserIDs implements biz.Store.
func (s *Store) OpenReportedUserIDs(ctx context.Context) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Distinct("reported_id").Where("status = ?", enum.ReportStatusOpen).
		Pluck("reported_id", &out).Error
	return out, err
}
