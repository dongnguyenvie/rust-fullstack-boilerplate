// Package storage is the discovery module's persistence with GORM: Boosts and the daily Top Picks
// sets. Every query starts from dbtx.Conn, so it joins the transaction ctx carries (ENG-489); the
// deck reads other modules' data through their ports (ENG-567).
package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/discovery/biz"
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
