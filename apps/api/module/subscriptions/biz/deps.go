// Package biz is the subscriptions use cases: entitlements (SUB-4) and store purchases and
// notifications (SUB-7..17).
package biz

import (
	"context"
	"errors"
	"log/slog"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/component/events"
	"api/component/observability"
	"api/component/storeverify"
	"api/module/subscriptions/model"
)

// ErrDuplicate is returned by the store when a unique key already exists.
var ErrDuplicate = errors.New("duplicate")

// Store is the subscriptions storage: every service's store (storage.Store implements it). Every
// method joins the transaction ctx carries (InTx).
type Store interface {
	EntitlementsStore
	SubscriptionsStore
	MetricsStore
	PurgeStore
	UsersReadsStore
	ExportStore
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock     clock.Clock
	Log       *slog.Logger
	Cache     cache.Cache
	Events    events.Publisher
	Analytics observability.Analytics
	Audit     audit.Writer
	Stores    storeverify.Stores

	Accounts    Accounts
	DemoMembers DemoMembers
}

// storeErr maps a storeverify error to the client error.
func storeErr(err error) error {
	switch {
	case errors.Is(err, storeverify.ErrInvalid):
		return model.ErrInvalidPurchase
	case errors.Is(err, storeverify.ErrUnavailable):
		return model.ErrStoreUnavailable.Wrap(err)
	}
	return err
}

func ptr[T any](v T) *T { return &v }

// txStore is what every service that opens a transaction needs.
type txStore interface {
	// InTx runs fn in a transaction; ctx passed to fn carries it.
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
}
