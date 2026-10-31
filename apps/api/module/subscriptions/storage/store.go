// Package storage implements the subscriptions module's persistence with GORM.
package storage

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/biz"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// dup maps a unique violation to biz.ErrDuplicate.
func dup(err error) error {
	var pg *pgconn.PgError
	if errors.Is(err, gorm.ErrDuplicatedKey) || (errors.As(err, &pg) && pg.Code == "23505") {
		return biz.ErrDuplicate
	}
	return err
}

var current = []string{string(enum.EntitlementStatusActive), string(enum.EntitlementStatusGrace)}

// InTx implements biz.Store; inside a transaction it nests (savepoint).
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}
