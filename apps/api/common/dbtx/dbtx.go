// Package dbtx is the only transaction carrier (ENG-489): an open GORM transaction rides in a
// context, so a store, another module's store, the audit writer or the events outbox called
// inside it joins the transaction instead of asking the pool for a second connection.
package dbtx

import (
	"context"
	"errors"
	"sync"

	"gorm.io/gorm"
)

type key struct{}

type hooksKey struct{}

// hooks are the AfterCommit functions registered inside one Run.
type hooks struct {
	mu  sync.Mutex
	fns []func(ctx context.Context)
}

func (h *hooks) add(fns ...func(ctx context.Context)) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.fns = append(h.fns, fns...)
}

func (h *hooks) take() []func(ctx context.Context) {
	h.mu.Lock()
	defer h.mu.Unlock()
	fns := h.fns
	h.fns = nil
	return fns
}

// With returns ctx carrying the open transaction tx. Stores use Run; With is for code that
// receives a transaction from elsewhere (a seed, a test).
func With(ctx context.Context, tx *gorm.DB) context.Context {
	return context.WithValue(ctx, key{}, tx)
}

// From is the transaction ctx carries, if any.
func From(ctx context.Context) (*gorm.DB, bool) {
	tx, ok := ctx.Value(key{}).(*gorm.DB)
	return tx, ok && tx != nil
}

// Conn is the transaction ctx carries, or db: every storage query starts from it.
func Conn(ctx context.Context, db *gorm.DB) *gorm.DB {
	if tx, ok := From(ctx); ok {
		return tx.WithContext(ctx)
	}
	return db.WithContext(ctx)
}

// Run runs fn in a transaction (a savepoint when ctx already carries one); ctx passed to fn
// carries it. After the outermost transaction commits, the functions registered with
// AfterCommit run in order; a rollback (of the transaction, or of the savepoint they were
// registered in) drops them.
func Run(ctx context.Context, db *gorm.DB, fn func(ctx context.Context) error) error {
	_, nested := From(ctx)
	parent, _ := ctx.Value(hooksKey{}).(*hooks)
	own := &hooks{}
	err := Conn(ctx, db).Transaction(func(tx *gorm.DB) error {
		return fn(context.WithValue(With(ctx, tx), hooksKey{}, own))
	})
	if err != nil {
		return err
	}
	if nested && parent != nil {
		parent.add(own.take()...)
		return nil
	}
	after := detached(ctx)
	for _, f := range own.take() {
		f(after)
	}
	return nil
}

// AfterCommit registers fn to run once after the transaction ctx carries commits, on
// context.WithoutCancel(ctx) without the transaction, so a client that leaves does not cancel it
// (ENG-489). fn must use the ctx it receives, not the one of the transaction. Outside a
// transaction fn runs at once, on the same detached context.
func AfterCommit(ctx context.Context, fn func(ctx context.Context)) {
	if h, ok := ctx.Value(hooksKey{}).(*hooks); ok && h != nil {
		if _, inTx := From(ctx); inTx {
			h.add(fn)
			return
		}
	}
	fn(detached(ctx))
}

// detached is ctx without its cancel, its deadline and any transaction or hooks it carries.
func detached(ctx context.Context) context.Context {
	ctx = context.WithoutCancel(ctx)
	ctx = context.WithValue(ctx, key{}, (*gorm.DB)(nil))
	return context.WithValue(ctx, hooksKey{}, (*hooks)(nil))
}

// First is the first row of q, or nil when there is none.
func First[T any](q *gorm.DB) (*T, error) {
	var row T
	err := q.Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}
