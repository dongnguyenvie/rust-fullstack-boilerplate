package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/photos/biz"
	"api/module/photos/model"
)

var _ biz.ExportStore = (*Store)(nil)

// ExportPhotos implements biz.ExportStore.
func (s *Store) ExportPhotos(ctx context.Context, userID string) ([]biz.ExportPhoto, *biz.ExportVideo, error) {
	db := dbtx.Conn(ctx, s.db)
	var rows []model.Photo
	if err := db.Where("user_id = ? AND deleted_at IS NULL", userID).Order("position ASC").Find(&rows).Error; err != nil {
		return nil, nil, err
	}
	photos := make([]biz.ExportPhoto, len(rows))
	for i, p := range rows {
		photos[i] = biz.ExportPhoto{
			ID: p.ID, Position: p.Position, Width: p.Width, Height: p.Height, ContentType: p.ContentType,
			SizeBytes: p.SizeBytes, ModerationStatus: string(p.ModerationStatus), RejectionReason: p.RejectionReason,
			ModeratedAt: p.ModeratedAt, CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt, Key: p.StorageKey,
		}
	}
	var videos []model.ProfileVideo
	if err := db.Where("user_id = ? AND deleted_at IS NULL", userID).Limit(1).Find(&videos).Error; err != nil {
		return nil, nil, err
	}
	var video *biz.ExportVideo
	if len(videos) > 0 {
		v := videos[0]
		video = &biz.ExportVideo{DurationMs: v.DurationMs, ContentType: v.ContentType, ModerationStatus: string(v.ModerationStatus), CreatedAt: v.CreatedAt}
	}
	return photos, video, nil
}
