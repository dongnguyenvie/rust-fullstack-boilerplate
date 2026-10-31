package storage

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/appconfig/model"
)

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
