// Package storage is the swipes module's persistence with GORM: every query starts from
// dbtx.Conn, so it joins the transaction ctx carries (ENG-489).
package storage

import (
	"context"
	"database/sql/driver"
	"strings"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/swipes/biz"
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

// InSwiperLock implements biz.SwipeStore: the advisory lock serialises a member's swipes and
// rewinds, so "the last swipe" and the allowance counts are well defined (DIS-52).
func (s *Store) InSwiperLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		if err := dbtx.Conn(ctx, s.db).Exec(`SELECT pg_advisory_xact_lock(hashtext(?))`, "swipes:"+userID).Error; err != nil {
			return err
		}
		return fn(ctx)
	})
}

// pgArray passes a slice as one Postgres array parameter; cast it in SQL.
type pgArray []string

// Value implements driver.Valuer.
func (a pgArray) Value() (driver.Value, error) {
	quoted := make([]string, len(a))
	r := strings.NewReplacer(`\`, `\\`, `"`, `\"`)
	for i, v := range a {
		quoted[i] = `"` + r.Replace(v) + `"`
	}
	return "{" + strings.Join(quoted, ",") + "}", nil
}
