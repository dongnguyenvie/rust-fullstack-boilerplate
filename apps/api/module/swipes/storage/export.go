package storage

import (
	"context"

	"api/module/swipes/biz"
	"api/module/swipes/model"
)

// Export lists the member's swipes, oldest first.
func (s *Store) Export(ctx context.Context, userID string) ([]biz.ExportSwipe, error) {
	var rows []model.Swipe
	err := s.db.WithContext(ctx).Where("swiper_id = ?", userID).Order("created_at ASC").Find(&rows).Error
	out := make([]biz.ExportSwipe, len(rows))
	for i, r := range rows {
		out[i] = biz.ExportSwipe{Action: r.Action, TargetID: r.TargetID, At: r.CreatedAt}
	}
	return out, err
}
