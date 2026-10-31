package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/admin/biz"
	"api/module/admin/model"
)

var _ biz.ModerationReadsStore = (*Store)(nil)

// StaffEmails implements biz.ModerationReadsStore.
func (s *Store) StaffEmails(ctx context.Context, ids []string) (map[string]string, error) {
	var rows []model.Account
	if err := dbtx.Conn(ctx, s.db).Select("id", "email").Where("id IN ?", ids).Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make(map[string]string, len(rows))
	for _, r := range rows {
		out[r.ID] = r.Email
	}
	return out, nil
}
