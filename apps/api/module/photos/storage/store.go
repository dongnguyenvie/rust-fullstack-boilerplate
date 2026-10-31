// Package storage is the photos module's persistence with GORM: every query starts from
// dbtx.Conn, so it joins the transaction ctx carries (ENG-489).
package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/photos/biz"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// InTx runs fn in a transaction, a savepoint when ctx already carries one (ENG-489).
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}

// Lock takes pg_advisory_xact_lock(hashtext(key)) in the transaction ctx carries.
func (s *Store) Lock(ctx context.Context, key string) error {
	return dbtx.Conn(ctx, s.db).Exec("SELECT pg_advisory_xact_lock(hashtext(?))", key).Error
}
