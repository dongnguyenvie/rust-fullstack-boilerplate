package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// TransactionByID implements biz.Store.
func (s *Store) TransactionByID(ctx context.Context, id string) (*model.StoreTransaction, error) {
	return dbtx.First[model.StoreTransaction](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// TransactionByOriginal implements biz.Store.
func (s *Store) TransactionByOriginal(ctx context.Context, store enum.SubscriptionStore, originalID string) (*model.StoreTransaction, error) {
	return dbtx.First[model.StoreTransaction](dbtx.Conn(ctx, s.db).Where("store = ? AND original_transaction_id = ?", string(store), originalID))
}

// CreateTransaction implements biz.Store.
func (s *Store) CreateTransaction(ctx context.Context, t *model.StoreTransaction) error {
	return dup(dbtx.Conn(ctx, s.db).Create(t).Error)
}

// UpdateTransaction implements biz.Store: only the columns a verification or a notification
// changes, so a concurrent change to another column is not overwritten.
func (s *Store) UpdateTransaction(ctx context.Context, t *model.StoreTransaction) error {
	return dbtx.Conn(ctx, s.db).Model(&model.StoreTransaction{}).Where("id = ?", t.ID).Updates(map[string]any{
		"product_id": t.ProductID, "transaction_id": t.TransactionID, "environment": t.Environment,
		"purchased_at": t.PurchasedAt, "expires_at": t.ExpiresAt, "auto_renew": t.AutoRenew, "status": t.Status,
		"revoked_at": t.RevokedAt, "is_trial": t.IsTrial, "offer_type": t.OfferType, "payload": t.Payload,
		"updated_at": t.UpdatedAt,
	}).Error
}

// ExpireTransaction implements biz.Store.
func (s *Store) ExpireTransaction(ctx context.Context, id string, now time.Time) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		err := dbtx.Conn(ctx, s.db).Model(&model.StoreTransaction{}).Where("id = ?", id).
			Updates(map[string]any{"status": string(enum.StoreTransactionStatusExpired), "updated_at": now}).Error
		if err != nil {
			return err
		}
		return dbtx.Conn(ctx, s.db).Model(&model.Entitlement{}).
			Where("transaction_id = ? AND status IN ? AND expires_at <= ?", id, current, now).
			Updates(map[string]any{"status": string(enum.EntitlementStatusExpired), "updated_at": now}).Error
	})
}

// EndTransaction implements biz.Store.
func (s *Store) EndTransaction(ctx context.Context, id string, now time.Time) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		err := dbtx.Conn(ctx, s.db).Model(&model.StoreTransaction{}).Where("id = ?", id).
			Updates(map[string]any{"status": string(enum.StoreTransactionStatusExpired), "auto_renew": false, "updated_at": now}).Error
		if err != nil {
			return err
		}
		return dbtx.Conn(ctx, s.db).Model(&model.Entitlement{}).Where("transaction_id = ? AND status IN ?", id, current).
			Updates(map[string]any{"status": string(enum.EntitlementStatusExpired), "expires_at": now, "updated_at": now}).Error
	})
}

// LiveTransactions implements biz.Store.
func (s *Store) LiveTransactions(ctx context.Context, afterID string, limit int) ([]model.StoreTransaction, error) {
	var rows []model.StoreTransaction
	live := []string{
		string(enum.StoreTransactionStatusActive), string(enum.StoreTransactionStatusGrace), string(enum.StoreTransactionStatusOnHold),
	}
	q := dbtx.Conn(ctx, s.db).Where("status IN ?", live)
	if afterID != "" {
		q = q.Where("id > ?", afterID)
	}
	err := q.Order("id ASC").Limit(limit).Find(&rows).Error
	return rows, err
}
