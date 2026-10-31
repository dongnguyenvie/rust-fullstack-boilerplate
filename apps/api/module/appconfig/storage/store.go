// Package storage is the GORM persistence of the appconfig module: every query starts from
// dbtx.Conn, so it joins the transaction ctx carries.
package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/appconfig/biz"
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
