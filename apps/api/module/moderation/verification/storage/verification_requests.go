package storage

import (
	"context"
	"time"

	"github.com/lib/pq"

	"api/common/dbtx"
	"api/module/moderation/model"
)

// CreateVerification implements biz.StartVerificationStore.
func (s *Store) CreateVerification(ctx context.Context, v *model.Verification) error {
	if v.PhotoIDs == nil {
		v.PhotoIDs = pq.StringArray{}
	}
	return dbtx.Conn(ctx, s.db).Create(v).Error
}

// VerificationByID implements biz.DeciderStore.
func (s *Store) VerificationByID(ctx context.Context, id string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// OwnedVerification implements biz.OwnedStore.
func (s *Store) OwnedVerification(ctx context.Context, userID, id string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("id = ? AND user_id = ?", id, userID))
}

// UpdateVerification implements biz.DeciderStore: the columns the upload, the submission and the
// face check change; the decision is DecideVerification, the purge MarkSelfieDeleted.
func (s *Store) UpdateVerification(ctx context.Context, v *model.Verification) error {
	photoIDs := v.PhotoIDs
	if photoIDs == nil {
		photoIDs = pq.StringArray{}
	}
	return dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("id = ?", v.ID).Updates(map[string]any{
		"status": v.Status, "file_id": v.FileID, "storage_key": v.StorageKey, "bucket": v.Bucket, "photo_ids": photoIDs,
		"provider": v.Provider, "similarity": v.Similarity, "face_count": v.FaceCount, "submitted_at": v.SubmittedAt,
		"updated_at": v.UpdatedAt,
	}).Error
}

// MarkSelfieDeleted implements biz.SelfieStore.
func (s *Store) MarkSelfieDeleted(ctx context.Context, requestID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("id = ?", requestID).
		Updates(map[string]any{"selfie_deleted_at": at, "updated_at": at}).Error
}

// DeleteStartedVerifications implements biz.StartVerificationStore: one member's STARTED
// requests when userID is set, otherwise every STARTED request created before `before`.
func (s *Store) DeleteStartedVerifications(ctx context.Context, userID string, before *time.Time) error {
	q := dbtx.Conn(ctx, s.db).Where("status = ?", model.VerificationStarted)
	if userID != "" {
		q = q.Where("user_id = ?", userID)
	}
	if before != nil {
		q = q.Where("created_at < ?", *before)
	}
	return q.Delete(&model.Verification{}).Error
}

// PendingVerification implements biz.StartVerificationStore.
func (s *Store) PendingVerification(ctx context.Context, userID string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("user_id = ? AND status = ?", userID, model.VerificationPending))
}

// LatestVerification implements biz.MyVerificationStore.
func (s *Store) LatestVerification(ctx context.Context, userID string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("user_id = ? AND status <> ?", userID, model.VerificationStarted).Order("created_at DESC"))
}

// RejectedVerificationsSince implements biz.MyVerificationStore.
func (s *Store) RejectedVerificationsSince(ctx context.Context, userID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("user_id = ? AND status = ? AND decided_at >= ?", userID, model.VerificationRejected, since).Count(&n).Error
	return int(n), err
}

// RejectedVerifications implements biz.VerificationQueueStore.
func (s *Store) RejectedVerifications(ctx context.Context, userIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(userIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		UserID string
		N      int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Select("user_id, count(*) AS n").Where("user_id IN ? AND status = ?", userIDs, model.VerificationRejected).Group("user_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.UserID] = r.N
	}
	return out, err
}

// PendingVerifications implements biz.VerificationQueueStore.
func (s *Store) PendingVerifications(ctx context.Context, offset, limit int) ([]model.Verification, error) {
	var rows []model.Verification
	err := dbtx.Conn(ctx, s.db).Where("status = ?", model.VerificationPending).Order("submitted_at ASC, id ASC").Offset(offset).Limit(limit).Find(&rows).Error
	return rows, err
}

// DecideVerification implements biz.DeciderStore.
func (s *Store) DecideVerification(ctx context.Context, v *model.Verification, approve bool, at time.Time) (bool, error) {
	status := model.VerificationRejected
	if approve {
		status = model.VerificationApproved
	}
	res := dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("id = ? AND status = ?", v.ID, model.VerificationPending).
		Updates(map[string]any{"status": status, "method": v.Method, "reason": v.Reason, "reviewed_by_id": v.ReviewedByID, "decided_at": at, "updated_at": at})
	if res.RowsAffected > 0 {
		v.Status, v.DecidedAt = status, &at
	}
	return res.RowsAffected > 0, res.Error
}

// SelfiesDue implements biz.PurgeSelfiesStore.
func (s *Store) SelfiesDue(ctx context.Context, before time.Time, limit int) ([]model.Verification, error) {
	var rows []model.Verification
	err := dbtx.Conn(ctx, s.db).Where("status IN ? AND selfie_deleted_at IS NULL AND decided_at < ?", []string{model.VerificationApproved, model.VerificationRejected}, before).Limit(limit).Find(&rows).Error
	return rows, err
}

// VerificationsOf implements biz.OnPurgedStore.
func (s *Store) VerificationsOf(ctx context.Context, userID string) ([]model.Verification, error) {
	var rows []model.Verification
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Find(&rows).Error
	return rows, err
}

// DeleteVerificationsOf implements biz.OnPurgedStore.
func (s *Store) DeleteVerificationsOf(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.Verification{}).Error
}
