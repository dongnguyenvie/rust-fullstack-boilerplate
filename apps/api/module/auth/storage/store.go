// Package storage is the auth module's persistence with GORM: every query starts from dbtx.Conn,
// so it joins the transaction ctx carries (ENG-489). It maps the tables auth owns: identities,
// sessions and consents.
package storage

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/auth/biz"
)

// Store implements biz.Store on Postgres.
type Store struct {
	db *gorm.DB
}

var _ biz.Store = (*Store)(nil)

// New returns the store.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// InTx runs fn in a transaction, a savepoint when ctx already carries one (ENG-489).
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}

func conflict(err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return errors.Join(biz.ErrConflict, err)
	}
	return err
}

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
