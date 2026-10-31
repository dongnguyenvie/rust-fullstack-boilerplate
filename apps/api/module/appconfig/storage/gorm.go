// Package storage is the GORM implementation of the appconfig biz store.
package storage

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/appconfig/biz"
	"api/module/appconfig/model"
)

// Store is the GORM store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// GetOrCreateConfig reads the settings row, creating it on first read.
func (s *Store) GetOrCreateConfig(ctx context.Context) (model.AppConfig, error) {
	row := model.AppConfig{ID: model.RowID, UpdatedAt: time.Now().UTC()}
	db := dbtx.Conn(ctx, s.db)
	if err := db.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error; err != nil {
		return row, err
	}
	err := db.Where("id = ?", model.RowID).Take(&row).Error
	return row, err
}

// SaveConfig applies the changes and returns the row.
func (s *Store) SaveConfig(ctx context.Context, changes map[string]any) (model.AppConfig, error) {
	if _, err := s.GetOrCreateConfig(ctx); err != nil {
		return model.AppConfig{}, err
	}
	changes["updated_at"] = time.Now().UTC()
	db := dbtx.Conn(ctx, s.db)
	if err := db.Model(&model.AppConfig{}).Where("id = ?", model.RowID).Updates(changes).Error; err != nil {
		return model.AppConfig{}, err
	}
	var row model.AppConfig
	err := db.Where("id = ?", model.RowID).Take(&row).Error
	return row, err
}

// LatestLegal returns the most recently published document of a type and locale.
func (s *Store) LatestLegal(ctx context.Context, t enum.LegalDocumentType, l enum.Locale) (model.LegalDocument, bool, error) {
	var d model.LegalDocument
	err := dbtx.Conn(ctx, s.db).Where("type = ? AND locale = ?", t, l).Order("published_at DESC").Take(&d).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return d, false, nil
	}
	return d, err == nil, err
}

// CreateLegal inserts a document.
func (s *Store) CreateLegal(ctx context.Context, d model.LegalDocument) error {
	err := dbtx.Conn(ctx, s.db).Create(&d).Error
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return model.ErrVersionExists
	}
	return err
}
