package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/profiles/model"
)

// Prompts implements biz.MyProfileStore: the prompts of the members, in display order.
func (s *Store) Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error) {
	var rows []model.ProfilePrompt
	err := dbtx.Conn(ctx, s.db).Where("user_id IN ?", userIDs).Order("user_id ASC, position ASC").Find(&rows).Error
	return rows, err
}
