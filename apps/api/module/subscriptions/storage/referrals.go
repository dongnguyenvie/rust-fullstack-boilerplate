package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// InviteCodeOf implements biz.Store.
func (s *Store) InviteCodeOf(ctx context.Context, userID string) (*model.InviteCode, error) {
	return dbtx.First[model.InviteCode](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// InviteByCode implements biz.Store.
func (s *Store) InviteByCode(ctx context.Context, code string) (*model.InviteCode, error) {
	return dbtx.First[model.InviteCode](dbtx.Conn(ctx, s.db).Where("code = ?", code))
}

// CreateInviteCode implements biz.Store.
func (s *Store) CreateInviteCode(ctx context.Context, c *model.InviteCode) error {
	return dup(dbtx.Conn(ctx, s.db).Create(c).Error)
}

// CountReferrals implements biz.Store.
func (s *Store) CountReferrals(ctx context.Context, inviterID string, status enum.ReferralStatus) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Referral{}).Where("inviter_id = ? AND status = ?", inviterID, string(status)).Count(&n).Error
	return int(n), err
}

// ReferralOf implements biz.Store.
func (s *Store) ReferralOf(ctx context.Context, inviteeID string) (*model.Referral, error) {
	return dbtx.First[model.Referral](dbtx.Conn(ctx, s.db).Where("invitee_id = ?", inviteeID))
}

// CreateReferral implements biz.Store.
func (s *Store) CreateReferral(ctx context.Context, r *model.Referral) error {
	return dup(dbtx.Conn(ctx, s.db).Create(r).Error)
}

// PendingReferrals implements biz.Store.
func (s *Store) PendingReferrals(ctx context.Context, limit int) ([]model.Referral, error) {
	var rows []model.Referral
	err := dbtx.Conn(ctx, s.db).Where("status = ?", string(enum.ReferralStatusPending)).Order("created_at ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// ClaimReferral implements biz.Store.
func (s *Store) ClaimReferral(ctx context.Context, id string, now time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Referral{}).Where("id = ? AND status = ?", id, string(enum.ReferralStatusPending)).
		Updates(map[string]any{"status": string(enum.ReferralStatusRewarded), "settled_at": now})
	return res.RowsAffected > 0, res.Error
}

// ReopenReferral implements biz.Store.
func (s *Store) ReopenReferral(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Referral{}).Where("id = ?", id).
		Updates(map[string]any{"status": string(enum.ReferralStatusPending), "settled_at": nil}).Error
}

// CloseReferral implements biz.Store.
func (s *Store) CloseReferral(ctx context.Context, id string, status enum.ReferralStatus, reason *string, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Referral{}).Where("id = ?", id).
		Updates(map[string]any{"status": string(status), "reject_reason": reason, "settled_at": now}).Error
}
