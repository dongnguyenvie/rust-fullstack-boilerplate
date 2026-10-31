package storage

import (
	"context"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// Balance implements biz.Store.
func (s *Store) Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error) {
	var sum int
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT coalesce(sum(delta), 0)::int FROM balance_ledger_entries WHERE user_id = ? AND kind = ?`,
		userID, string(kind)).Scan(&sum).Error
	return sum, err
}

// Purchase implements biz.Store.
func (s *Store) Purchase(ctx context.Context, store enum.SubscriptionStore, transactionID string) (*model.BalanceLedgerEntry, error) {
	return dbtx.First[model.BalanceLedgerEntry](dbtx.Conn(ctx, s.db).Where("reason = ? AND store = ? AND transaction_id = ?",
		string(enum.BalanceReasonPurchase), string(store), transactionID))
}

// InsertLedger implements biz.Store.
func (s *Store) InsertLedger(ctx context.Context, e *model.BalanceLedgerEntry) error {
	return dup(dbtx.Conn(ctx, s.db).Create(e).Error)
}

// LockBalance implements biz.Store.
func (s *Store) LockBalance(ctx context.Context, userID string, kind enum.ConsumableKind) error {
	return dbtx.Conn(ctx, s.db).Exec(`SELECT pg_advisory_xact_lock(hashtext(?))`, "balance:"+userID+":"+string(kind)).Error
}
