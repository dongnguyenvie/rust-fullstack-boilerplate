package storage

import (
	"context"
	"errors"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/users/biz"
	"api/module/users/model"
	"api/module/users/port"
)

var _ biz.AuthReadsStore = (*Store)(nil)

// FindAuthMember implements biz.AuthReadsStore.
func (s *Store) FindAuthMember(ctx context.Context, id string) (*model.User, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.User](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// CreateAuthMember implements biz.AuthReadsStore: only the columns sign-in sets, so the others
// keep their database defaults.
func (s *Store) CreateAuthMember(ctx context.Context, m model.User) error {
	err := dbtx.Conn(ctx, s.db).Select("ID", "Email", "Phone", "Name", "Status", "CreatedAt", "UpdatedAt").Create(&m).Error
	if errors.Is(conflict(err), biz.ErrConflict) {
		return errors.Join(port.ErrConflict, err)
	}
	return err
}

// SetAuthMemberName implements biz.AuthReadsStore.
func (s *Store) SetAuthMemberName(ctx context.Context, id, name string, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("id = ?", id).
		Updates(map[string]any{"name": name, "updated_at": now}).Error
}

// TouchAuthMemberLastActive implements biz.AuthReadsStore: the guard keeps the write to once per
// throttle window across replicas (ENG-575).
func (s *Store) TouchAuthMemberLastActive(ctx context.Context, id string, now time.Time, throttle time.Duration) error {
	return dbtx.Conn(ctx, s.db).Model(&model.User{}).
		Where("id = ? AND (last_active_at IS NULL OR last_active_at < ?)", id, now.Add(-throttle)).
		UpdateColumn("last_active_at", now).Error
}
