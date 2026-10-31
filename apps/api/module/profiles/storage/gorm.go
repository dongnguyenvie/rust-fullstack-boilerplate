// Package storage holds the implementations of the profiles biz interfaces: the GORM store and
// the Spotify Web API client (with its dev stub).
package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/module/profiles/biz"
	"api/module/profiles/model"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

// New returns the store.
func New(db *gorm.DB) *Store { return &Store{db: db} }

var _ biz.Store = (*Store)(nil)

func (s *Store) q(ctx context.Context) *gorm.DB { return s.db.WithContext(ctx) }

// Profile implements biz.Store.
func (s *Store) Profile(ctx context.Context, userID string) (*model.Profile, error) {
	return first[model.Profile](s.q(ctx).Where("user_id = ?", userID))
}

// Profiles implements biz.Store.
func (s *Store) Profiles(ctx context.Context, userIDs []string) ([]model.Profile, error) {
	var rows []model.Profile
	err := s.q(ctx).Where("user_id IN ?", userIDs).Find(&rows).Error
	return rows, err
}

// Prompts implements biz.Store.
func (s *Store) Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error) {
	var rows []model.ProfilePrompt
	err := s.q(ctx).Where("user_id IN ?", userIDs).Order("user_id ASC, position ASC").Find(&rows).Error
	return rows, err
}

// SaveProfile inserts the row with the column defaults when it is missing, then updates cols.
func (s *Store) SaveProfile(ctx context.Context, userID string, cols map[string]any, prompts *[]model.ProfilePrompt, now time.Time) error {
	return s.q(ctx).Transaction(func(tx *gorm.DB) error {
		row := model.NewProfile(userID, now)
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error; err != nil {
			return err
		}
		if len(cols) > 0 {
			update := map[string]any{"updated_at": now}
			for k, v := range cols {
				update[k] = v
			}
			if err := tx.Model(&model.Profile{}).Where("user_id = ?", userID).Updates(update).Error; err != nil {
				return err
			}
		}
		if prompts == nil {
			return nil
		}
		if err := tx.Where("user_id = ?", userID).Delete(&model.ProfilePrompt{}).Error; err != nil {
			return err
		}
		if len(*prompts) == 0 {
			return nil
		}
		return tx.Create(prompts).Error
	})
}

// Discovery implements biz.Store.
func (s *Store) Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error) {
	return first[model.DiscoveryPreference](s.q(ctx).Where("user_id = ?", userID))
}

// SaveDiscovery implements biz.Store.
func (s *Store) SaveDiscovery(ctx context.Context, p model.DiscoveryPreference) error {
	return s.q(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"max_distance_km", "age_min", "age_max", "widen_when_empty", "updated_at"}),
	}).Create(&p).Error
}

// EnsureDiscovery implements biz.Store.
func (s *Store) EnsureDiscovery(ctx context.Context, p model.DiscoveryPreference) error {
	return s.q(ctx).Clauses(clause.OnConflict{DoNothing: true}).Create(&p).Error
}

// PurgeMember implements biz.Store.
func (s *Store) PurgeMember(ctx context.Context, userID string) error {
	return s.q(ctx).Transaction(func(tx *gorm.DB) error {
		for _, m := range []any{&model.Profile{}, &model.ProfilePrompt{}, &model.DiscoveryPreference{}, &model.ConnectedAccount{}} {
			if err := tx.Where("user_id = ?", userID).Delete(m).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

// Account implements biz.Store.
func (s *Store) Account(ctx context.Context, userID, provider string) (*model.ConnectedAccount, error) {
	return first[model.ConnectedAccount](s.q(ctx).Where("user_id = ? AND provider = ?", userID, provider))
}

// Accounts implements biz.Store.
func (s *Store) Accounts(ctx context.Context, userIDs []string, provider string) ([]model.ConnectedAccount, error) {
	var rows []model.ConnectedAccount
	err := s.q(ctx).Where("user_id IN ? AND provider = ?", userIDs, provider).Find(&rows).Error
	return rows, err
}

// StoreAccount implements biz.Store.
func (s *Store) StoreAccount(ctx context.Context, a model.ConnectedAccount) error {
	return s.q(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("provider = ? AND external_id = ? AND user_id <> ?", a.Provider, a.ExternalID, a.UserID).
			Delete(&model.ConnectedAccount{}).Error; err != nil {
			return err
		}
		return tx.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "user_id"}, {Name: "provider"}},
			DoUpdates: clause.AssignmentColumns([]string{
				"external_id", "display_name", "access_token", "refresh_token", "token_expires_at", "scopes",
				"top_artists", "refreshed_at", "updated_at",
			}),
		}).Create(&a).Error
	})
}

// UpdateAccount implements biz.Store.
func (s *Store) UpdateAccount(ctx context.Context, id string, cols map[string]any) error {
	return s.q(ctx).Model(&model.ConnectedAccount{}).Where("id = ?", id).Updates(cols).Error
}

// DeleteAccount implements biz.Store.
func (s *Store) DeleteAccount(ctx context.Context, id string) error {
	return s.q(ctx).Where("id = ?", id).Delete(&model.ConnectedAccount{}).Error
}

// DeleteAccounts implements biz.Store.
func (s *Store) DeleteAccounts(ctx context.Context, userID, provider string) error {
	return s.q(ctx).Where("user_id = ? AND provider = ?", userID, provider).Delete(&model.ConnectedAccount{}).Error
}

// StaleAccounts implements biz.Store.
func (s *Store) StaleAccounts(ctx context.Context, provider string, before time.Time, limit int) ([]model.ConnectedAccount, error) {
	var rows []model.ConnectedAccount
	err := s.q(ctx).Where("provider = ? AND refreshed_at < ?", provider, before).
		Order("refreshed_at ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// first returns the first row of q, or nil when there is none.
func first[T any](q *gorm.DB) (*T, error) {
	var row T
	err := q.Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}
