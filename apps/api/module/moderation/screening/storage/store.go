// Package storage is the GORM implementation of the screening biz Store: the photo_reviews table.
package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/moderation/screening/biz"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

// New returns the store.
func New(db *gorm.DB) *Store { return &Store{db: db} }

var _ biz.Store = (*Store)(nil)

// InTx runs fn in one transaction (common/dbtx): every call made with the ctx fn receives joins it.
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}
