package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
)

var noticeTypes = []string{string(enum.ModerationActionTypeWarn), string(enum.ModerationActionTypeClearContent)}

// CreateAction implements biz.Store.
func (s *Store) CreateAction(ctx context.Context, a *model.Action) error {
	return dbtx.Conn(ctx, s.db).Create(a).Error
}

// ActionByID implements biz.Store.
func (s *Store) ActionByID(ctx context.Context, id string) (*model.Action, error) {
	return dbtx.First[model.Action](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ActionsByID implements biz.Store.
func (s *Store) ActionsByID(ctx context.Context, ids []string) ([]model.Action, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	return all[model.Action](dbtx.Conn(ctx, s.db).Where("id IN ?", ids))
}

// ActionsOf implements biz.Store.
func (s *Store) ActionsOf(ctx context.Context, userID string, limit int) ([]model.Action, error) {
	return all[model.Action](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("created_at DESC").Limit(limit))
}

// Notices implements biz.Store.
func (s *Store) Notices(ctx context.Context, userID string) ([]model.Action, error) {
	return all[model.Action](dbtx.Conn(ctx, s.db).Where("user_id = ? AND type IN ? AND acknowledged_at IS NULL", userID, noticeTypes).Order("created_at ASC"))
}

// Acknowledge implements biz.Store.
func (s *Store) Acknowledge(ctx context.Context, userID, actionID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Action{}).Where("id = ? AND user_id = ? AND type IN ? AND acknowledged_at IS NULL", actionID, userID, noticeTypes).
		Update("acknowledged_at", at).Error
}

// LatestAction implements biz.Store.
func (s *Store) LatestAction(ctx context.Context, userID string, typ enum.ModerationActionType) (*model.Action, error) {
	return dbtx.First[model.Action](dbtx.Conn(ctx, s.db).Where("user_id = ? AND type = ?", userID, string(typ)).Order("created_at DESC"))
}

// BannedBetween implements biz.Store.
func (s *Store) BannedBetween(ctx context.Context, start, end time.Time) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Action{}).Where("type = ? AND created_at >= ? AND created_at < ?", string(enum.ModerationActionTypeBan), start, end).
		Pluck("user_id", &out).Error
	return out, err
}
