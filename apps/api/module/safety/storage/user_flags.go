package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/safety/model"
)

// OpenFlag is the member's unresolved flag of the type, nil when none.
func (s *Store) OpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (*model.UserFlag, error) {
	return dbtx.First[model.UserFlag](dbtx.Conn(ctx, s.db).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, typ))
}

// HasOpenFlag reports an unresolved flag of the type.
func (s *Store) HasOpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (bool, error) {
	n, err := count(dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, typ))
	return n > 0, err
}

// CreateFlag inserts the flag.
func (s *Store) CreateFlag(ctx context.Context, f *model.UserFlag) error {
	return dbtx.Conn(ctx, s.db).Create(f).Error
}

// SetFlagPriority sets the priority of one flag.
func (s *Store) SetFlagPriority(ctx context.Context, flagID string, p enum.ModerationPriority, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("id = ?", flagID).Updates(map[string]any{"priority": p, "updated_at": at}).Error
}

// ResolveFlag closes the open flag of the type; false when none was open.
func (s *Store) ResolveFlag(ctx context.Context, userID string, typ enum.UserFlagType, resolution string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, typ).
		Updates(map[string]any{"resolved_at": at, "resolution": resolution, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// RecentClearedFlag reports a flag of the type still open or CLEARed after since.
func (s *Store) RecentClearedFlag(ctx context.Context, userID string, typ enum.UserFlagType, since time.Time) (bool, error) {
	n, err := count(dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where(
		"user_id = ? AND type = ? AND (resolved_at IS NULL OR (resolution = ? AND resolved_at > ?))",
		userID, typ, model.ResolutionClear, since))
	return n > 0, err
}

// AutoHiddenIDs lists the members with an open AUTO_HIDDEN flag.
func (s *Store) AutoHiddenIDs(ctx context.Context) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("type = ? AND resolved_at IS NULL", enum.UserFlagTypeAutoHidden).Pluck("user_id", &out).Error
	return out, err
}
