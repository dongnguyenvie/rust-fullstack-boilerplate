package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
)

// CreateAppeal implements biz.Store; false when the action already has an appeal.
func (s *Store) CreateAppeal(ctx context.Context, a *model.Appeal) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Clauses(onConflictNothing).Create(a)
	return res.RowsAffected > 0, res.Error
}

// AppealByID implements biz.Store.
func (s *Store) AppealByID(ctx context.Context, id string) (*model.Appeal, error) {
	return dbtx.First[model.Appeal](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// AppealByAction implements biz.Store.
func (s *Store) AppealByAction(ctx context.Context, actionID string) (*model.Appeal, error) {
	return dbtx.First[model.Appeal](dbtx.Conn(ctx, s.db).Where("action_id = ?", actionID))
}

// AppealsByStatus implements biz.Store: pending oldest first, decided newest first.
func (s *Store) AppealsByStatus(ctx context.Context, status enum.AppealStatus, offset, limit int) ([]model.Appeal, error) {
	order := "created_at DESC, id DESC"
	if status == enum.AppealStatusPending {
		order = "created_at ASC, id ASC"
	}
	return all[model.Appeal](dbtx.Conn(ctx, s.db).Where("status = ?", string(status)).Order(order).Offset(offset).Limit(limit))
}

// DecideAppeal implements biz.Store.
func (s *Store) DecideAppeal(ctx context.Context, id string, status enum.AppealStatus, note, actorID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Appeal{}).Where("id = ? AND status = ?", id, string(enum.AppealStatusPending)).
		Updates(map[string]any{"status": string(status), "note": note, "decided_by_id": actorID, "decided_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}
