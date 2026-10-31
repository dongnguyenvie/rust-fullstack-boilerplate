// Package storage is the moderation module's persistence with GORM, one file per table: the
// claims, actions, ban list and appeals, and the queue totals. Every query starts from
// dbtx.Conn, so it joins the transaction ctx carries (ENG-489). Reports, report snapshots and
// user flags are safety's, staff accounts admin's, members users': moderation reads them through
// their ports. Photo reviews and verification requests are the screening and verification
// sub-folders' storage.
package storage

import (
	"context"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/moderation/biz"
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

func all[T any](q *gorm.DB) ([]T, error) {
	var rows []T
	err := q.Find(&rows).Error
	return rows, err
}

func count(q *gorm.DB) (int, error) {
	var n int64
	err := q.Count(&n).Error
	return int(n), err
}

// onConflictNothing skips rows that violate a unique index (ban list values, one appeal per action).
var onConflictNothing = clause.OnConflict{DoNothing: true}
