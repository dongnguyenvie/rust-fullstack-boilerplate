package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/profiles/model"
)

// PurgeMember implements biz.OnPurgedStore: it removes the member's profile, prompts, settings
// and connected accounts in one transaction.
func (s *Store) PurgeMember(ctx context.Context, userID string) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		for _, m := range []any{&model.Profile{}, &model.ProfilePrompt{}, &model.DiscoveryPreference{}, &model.ConnectedAccount{}} {
			if err := db.Where("user_id = ?", userID).Delete(m).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
