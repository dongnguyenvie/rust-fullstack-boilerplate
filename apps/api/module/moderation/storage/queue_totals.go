package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/biz"
	"api/module/moderation/model"
)

// QueueTotals implements biz.Store (MOD-92): the photo, verification and appeal queues.
func (s *Store) QueueTotals(ctx context.Context) (biz.QueueTotals, error) {
	var t biz.QueueTotals
	oldest := func(q *gorm.DB, col string) (*time.Time, error) {
		var ts []*time.Time
		if err := q.Order(col+" ASC").Limit(1).Pluck(col, &ts).Error; err != nil || len(ts) == 0 {
			return nil, err
		}
		return ts[0], nil
	}
	photos := func() *gorm.DB {
		return dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("status = ?", string(enum.PhotoReviewStatusNeedsReview))
	}
	verifications := func() *gorm.DB {
		return dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("status = ?", model.VerificationPending)
	}
	var err error
	if t.PendingPhotos, err = count(photos()); err != nil {
		return t, err
	}
	if t.PendingVerifications, err = count(verifications()); err != nil {
		return t, err
	}
	if t.PendingAppeals, err = count(dbtx.Conn(ctx, s.db).Model(&model.Appeal{}).Where("status = ?", string(enum.AppealStatusPending))); err != nil {
		return t, err
	}
	if t.OldestPendingPhotoAt, err = oldest(photos(), "created_at"); err != nil {
		return t, err
	}
	t.OldestPendingVerificationAt, err = oldest(verifications(), "submitted_at")
	return t, err
}
