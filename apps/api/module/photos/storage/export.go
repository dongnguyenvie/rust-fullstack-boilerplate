package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/photos/biz"
	"api/module/photos/model"
)

// ExportPhotos implements biz.ExportStore.
func (s *Store) ExportPhotos(ctx context.Context, userID string) ([]biz.ExportPhoto, error) {
	var rows []model.Photo
	if err := dbtx.Conn(ctx, s.db).Where("user_id = ? AND deleted_at IS NULL", userID).Order("position ASC").Find(&rows).Error; err != nil {
		return nil, err
	}
	photos := make([]biz.ExportPhoto, len(rows))
	for i, p := range rows {
		photos[i] = biz.ExportPhoto{
			ID: p.ID, Position: p.Position, Width: p.Width, Height: p.Height, ContentType: p.ContentType,
			SizeBytes: p.SizeBytes, CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt, Key: p.StorageKey,
		}
	}
	return photos, nil
}
