package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/swipes/biz"
	"api/module/swipes/model"
)

var (
	_ biz.LimiterStore = (*Store)(nil)
	_ biz.RewindStore  = (*Store)(nil)
)

// LastRewindAt implements biz.LimiterStore.
func (s *Store) LastRewindAt(ctx context.Context, swiperID string) (*time.Time, error) {
	r, err := dbtx.First[model.SwipeRewind](dbtx.Conn(ctx, s.db).Where("swiper_id = ?", swiperID).Order("undone_at desc"))
	if err != nil || r == nil {
		return nil, err
	}
	return &r.UndoneAt, nil
}

// Rewind implements biz.RewindStore: the swipe is deleted and remembered as undone.
func (s *Store) Rewind(ctx context.Context, row *model.Swipe, undoneAt time.Time) error {
	db := dbtx.Conn(ctx, s.db)
	if err := db.Delete(&model.Swipe{}, "id = ?", row.ID).Error; err != nil {
		return err
	}
	return db.Create(&model.SwipeRewind{
		ID: ids.New(), SwipeID: row.ID, SwiperID: row.SwiperID, TargetID: row.TargetID, Action: row.Action,
		SwipedAt: row.CreatedAt, UndoneAt: undoneAt, CreatedAt: undoneAt,
	}).Error
}
