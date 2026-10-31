package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/swipes/biz"
	"api/module/swipes/model"
)

var _ biz.ExportStore = (*Store)(nil)

// Export implements biz.ExportStore.
func (s *Store) Export(ctx context.Context, userID string) ([]biz.ExportSwipe, error) {
	var rows []model.Swipe
	err := dbtx.Conn(ctx, s.db).Where("swiper_id = ?", userID).Order("created_at ASC").Find(&rows).Error
	out := make([]biz.ExportSwipe, len(rows))
	for i, r := range rows {
		out[i] = biz.ExportSwipe{Action: r.Action, TargetID: r.TargetID, At: r.CreatedAt}
	}
	return out, err
}
