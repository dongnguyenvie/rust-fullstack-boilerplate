package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/internal/enum"
	"api/module/users/model"
)

// LatestExport implements biz.MyDataExportStore.
func (s *Store) LatestExport(ctx context.Context, userID string) (*model.DataExport, error) {
	return dbtx.First[model.DataExport](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("requested_at DESC"))
}

// LatestCountedExport implements biz.RequestDataExportStore.
func (s *Store) LatestCountedExport(ctx context.Context, userID string) (*model.DataExport, error) {
	return dbtx.First[model.DataExport](dbtx.Conn(ctx, s.db).
		Where("user_id = ? AND status <> ?", userID, string(enum.DataExportStatusFailed)).Order("requested_at DESC"))
}

// CreateExport implements biz.RequestDataExportStore.
func (s *Store) CreateExport(ctx context.Context, row model.DataExport) error {
	return dbtx.Conn(ctx, s.db).Create(&row).Error
}

// FindExport implements biz.DownloadDataExportStore.
func (s *Store) FindExport(ctx context.Context, id string) (*model.DataExport, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.DataExport](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// MarkExportReady implements biz.BuildDataExportStore.
func (s *Store) MarkExportReady(ctx context.Context, id string, readyAt, expiresAt time.Time, key, bucket string, size int64) error {
	return dbtx.Conn(ctx, s.db).Model(&model.DataExport{}).Where("id = ?", id).Updates(map[string]any{
		"status": string(enum.DataExportStatusReady), "ready_at": readyAt, "expires_at": expiresAt,
		"storage_key": key, "bucket": bucket, "size_bytes": size,
	}).Error
}

// MarkExportFailed implements biz.BuildDataExportStore.
func (s *Store) MarkExportFailed(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.DataExport{}).
		Where("id = ? AND status = ?", id, string(enum.DataExportStatusPending)).
		Update("status", string(enum.DataExportStatusFailed)).Error
}

// DueExports implements biz.ExportExpiryStore.
func (s *Store) DueExports(ctx context.Context, now time.Time, limit int) ([]model.DataExport, error) {
	var rows []model.DataExport
	err := dbtx.Conn(ctx, s.db).Where("status = ? AND expires_at <= ?", string(enum.DataExportStatusReady), now).
		Limit(limit).Find(&rows).Error
	return rows, err
}

// MarkExportExpired implements biz.ExportExpiryStore.
func (s *Store) MarkExportExpired(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.DataExport{}).Where("id = ?", id).
		Updates(map[string]any{"status": string(enum.DataExportStatusExpired), "storage_key": nil, "bucket": nil}).Error
}

// ExportsOf implements biz.PurgeAccountStore.
func (s *Store) ExportsOf(ctx context.Context, userID string) ([]model.DataExport, error) {
	var rows []model.DataExport
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Find(&rows).Error
	return rows, err
}
