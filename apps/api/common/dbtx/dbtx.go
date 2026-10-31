// Package dbtx carries an open GORM transaction in a context, so a store or the audit writer
// called inside it joins the transaction instead of committing on its own.
package dbtx

import (
	"context"

	"gorm.io/gorm"
)

type key struct{}

// With returns ctx carrying the open transaction tx.
func With(ctx context.Context, tx *gorm.DB) context.Context {
	return context.WithValue(ctx, key{}, tx)
}

// From is the transaction ctx carries, if any.
func From(ctx context.Context) (*gorm.DB, bool) {
	tx, ok := ctx.Value(key{}).(*gorm.DB)
	return tx, ok
}

// Conn is the transaction ctx carries, or db.
func Conn(ctx context.Context, db *gorm.DB) *gorm.DB {
	if tx, ok := From(ctx); ok {
		return tx.WithContext(ctx)
	}
	return db.WithContext(ctx)
}

// Run runs fn in a transaction (a savepoint when ctx already carries one); ctx passed to fn
// carries it.
func Run(ctx context.Context, db *gorm.DB, fn func(ctx context.Context) error) error {
	return Conn(ctx, db).Transaction(func(tx *gorm.DB) error {
		return fn(With(ctx, tx))
	})
}
