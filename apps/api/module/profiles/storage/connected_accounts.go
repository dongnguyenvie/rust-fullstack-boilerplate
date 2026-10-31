package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/profiles/model"
)

// Account implements biz.MySpotifyStore.
func (s *Store) Account(ctx context.Context, userID, provider string) (*model.ConnectedAccount, error) {
	return dbtx.First[model.ConnectedAccount](dbtx.Conn(ctx, s.db).Where("user_id = ? AND provider = ?", userID, provider))
}

// Accounts implements biz.PublicSpotifyStore.
func (s *Store) Accounts(ctx context.Context, userIDs []string, provider string) ([]model.ConnectedAccount, error) {
	var rows []model.ConnectedAccount
	err := dbtx.Conn(ctx, s.db).Where("user_id IN ? AND provider = ?", userIDs, provider).Find(&rows).Error
	return rows, err
}

// AccountsOf implements biz.ExportStore: every connected account of the member, oldest first.
func (s *Store) AccountsOf(ctx context.Context, userID string) ([]model.ConnectedAccount, error) {
	var rows []model.ConnectedAccount
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("created_at ASC").Find(&rows).Error
	return rows, err
}

// StoreAccount implements biz.SpotifyCallbackStore: it upserts a by (user, provider) and removes
// the same external account from any other member.
func (s *Store) StoreAccount(ctx context.Context, a model.ConnectedAccount) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		if err := db.Where("provider = ? AND external_id = ? AND user_id <> ?", a.Provider, a.ExternalID, a.UserID).
			Delete(&model.ConnectedAccount{}).Error; err != nil {
			return err
		}
		return db.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "user_id"}, {Name: "provider"}},
			DoUpdates: clause.AssignmentColumns([]string{
				"external_id", "display_name", "access_token", "refresh_token", "token_expires_at", "scopes",
				"top_artists", "refreshed_at", "updated_at",
			}),
		}).Create(&a).Error
	})
}

// UpdateAccount implements biz.SpotifyAccountStore.
func (s *Store) UpdateAccount(ctx context.Context, id string, cols map[string]any) error {
	return dbtx.Conn(ctx, s.db).Model(&model.ConnectedAccount{}).Where("id = ?", id).Updates(cols).Error
}

// DeleteAccount implements biz.SpotifyAccountStore.
func (s *Store) DeleteAccount(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Where("id = ?", id).Delete(&model.ConnectedAccount{}).Error
}

// DeleteAccounts implements biz.DisconnectSpotifyStore.
func (s *Store) DeleteAccounts(ctx context.Context, userID, provider string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ? AND provider = ?", userID, provider).Delete(&model.ConnectedAccount{}).Error
}

// StaleAccounts implements biz.RefreshStaleSpotifyStore.
func (s *Store) StaleAccounts(ctx context.Context, provider string, before time.Time, limit int) ([]model.ConnectedAccount, error) {
	var rows []model.ConnectedAccount
	err := dbtx.Conn(ctx, s.db).Where("provider = ? AND refreshed_at < ?", provider, before).
		Order("refreshed_at ASC").Limit(limit).Find(&rows).Error
	return rows, err
}
