package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
)

// CreateReview implements biz.ScreeningsStore.
func (s *Store) CreateReview(ctx context.Context, r *model.PhotoReview) error {
	return dbtx.Conn(ctx, s.db).Create(r).Error
}

// ReviewByID implements biz.ScreenStore.
func (s *Store) ReviewByID(ctx context.Context, id string) (*model.PhotoReview, error) {
	return dbtx.First[model.PhotoReview](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// UpdateReview implements biz.DeciderStore: the columns a decision, the kept copy and the purge
// change; who, what and where the review screens never change.
func (s *Store) UpdateReview(ctx context.Context, r *model.PhotoReview) error {
	return dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("id = ?", r.ID).Updates(map[string]any{
		"status": r.Status, "reason": r.Reason, "labels": r.Labels, "top_confidence": r.TopConfidence, "phash": r.Phash,
		"face_count": r.FaceCount, "reviewed_by_id": r.ReviewedByID, "reviewed_at": r.ReviewedAt, "held_key": r.HeldKey,
		"held_bucket": r.HeldBucket, "purged_at": r.PurgedAt, "updated_at": r.UpdatedAt,
	}).Error
}

// MarkPurged implements biz.PurgeRejectedStore.
func (s *Store) MarkPurged(ctx context.Context, reviewID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("id = ?", reviewID).Updates(map[string]any{"purged_at": at, "updated_at": at}).Error
}

// NeedsReview implements biz.PhotoQueueStore.
func (s *Store) NeedsReview(ctx context.Context, offset, limit int) ([]model.PhotoReview, error) {
	var rows []model.PhotoReview
	err := dbtx.Conn(ctx, s.db).Where("status = ?", string(enum.PhotoReviewStatusNeedsReview)).
		Order("priority DESC, created_at ASC, id ASC").Offset(offset).Limit(limit).Find(&rows).Error
	return rows, err
}

// RejectedCountByOwner implements biz.PhotoQueueStore.
func (s *Store) RejectedCountByOwner(ctx context.Context, ownerIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(ownerIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		UserID string
		N      int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Select("user_id, count(*) AS n").Where("user_id IN ? AND status = ?", ownerIDs, string(enum.PhotoReviewStatusRejected)).Group("user_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.UserID] = r.N
	}
	return out, err
}

// RejectedHashes implements biz.ScreenStore.
func (s *Store) RejectedHashes(ctx context.Context, userID, exceptID string, limit int) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("user_id = ? AND status = ? AND phash IS NOT NULL AND id <> ?", userID, string(enum.PhotoReviewStatusRejected), exceptID).
		Order("created_at DESC").Limit(limit).Pluck("phash", &out).Error
	return out, err
}

// AutoRejectionsSince implements biz.DeciderStore.
func (s *Store) AutoRejectionsSince(ctx context.Context, userID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("user_id = ? AND status = ? AND reviewed_by_id IS NULL AND updated_at >= ?", userID, string(enum.PhotoReviewStatusRejected), since).Count(&n).Error
	return int(n), err
}

// StuckScreenings implements biz.SweepScreeningStore.
func (s *Store) StuckScreenings(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error) {
	var rows []model.PhotoReview
	err := dbtx.Conn(ctx, s.db).Where("status = ? AND created_at < ?", string(enum.PhotoReviewStatusScreening), before).Limit(limit).Find(&rows).Error
	return rows, err
}

// ScreenedAmong implements biz.SweepScreeningStore.
func (s *Store) ScreenedAmong(ctx context.Context, video bool, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	kind, col := enum.PhotoReviewKindProfile, "photo_id"
	if video {
		kind, col = enum.PhotoReviewKindVideo, "video_id"
	}
	var found []string
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Distinct(col).Where("kind = ? AND "+col+" IN ?", string(kind), ids).Pluck(col, &found).Error
	for _, id := range found {
		out[id] = true
	}
	return out, err
}

// RejectedDue implements biz.PurgeRejectedStore.
func (s *Store) RejectedDue(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error) {
	var rows []model.PhotoReview
	err := dbtx.Conn(ctx, s.db).Where("status = ? AND purged_at IS NULL AND updated_at < ?", string(enum.PhotoReviewStatusRejected), before).Order("updated_at ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// PhotoReviewsOf implements biz.PhotoScreeningsStore.
func (s *Store) PhotoReviewsOf(ctx context.Context, userID string) ([]model.PhotoReview, error) {
	var rows []model.PhotoReview
	err := dbtx.Conn(ctx, s.db).Where("user_id = ? AND kind = ? AND photo_id IS NOT NULL", userID, string(enum.PhotoReviewKindProfile)).Order("created_at DESC").Find(&rows).Error
	return rows, err
}
