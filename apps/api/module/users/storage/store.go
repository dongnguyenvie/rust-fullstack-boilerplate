// Package storage is the GORM implementation of the users biz Store: every query starts from
// dbtx.Conn, so it joins the transaction ctx carries (ENG-489).
package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/users/biz"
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
