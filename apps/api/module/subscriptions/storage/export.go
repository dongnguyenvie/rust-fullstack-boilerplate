package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
)

// Export lists the member's store transactions and entitlements, oldest first.
func (s *Store) Export(ctx context.Context, userID string) (biz.Export, error) {
	db := dbtx.Conn(ctx, s.db)
	out := biz.Export{Transactions: []biz.ExportTransaction{}, Entitlements: []biz.ExportEntitlement{}}
	var txs []model.StoreTransaction
	if err := db.Where("user_id = ?", userID).Order("purchased_at ASC").Find(&txs).Error; err != nil {
		return out, err
	}
	for _, t := range txs {
		out.Transactions = append(out.Transactions, biz.ExportTransaction{
			Store: t.Store, ProductID: t.ProductID, Environment: t.Environment, PurchasedAt: t.PurchasedAt,
			ExpiresAt: t.ExpiresAt, AutoRenew: t.AutoRenew, Status: t.Status, RevokedAt: t.RevokedAt,
		})
	}
	var ents []model.Entitlement
	if err := db.Where("user_id = ?", userID).Order("starts_at ASC").Find(&ents).Error; err != nil {
		return out, err
	}
	for _, e := range ents {
		out.Entitlements = append(out.Entitlements, biz.ExportEntitlement{Plan: e.Plan, StartsAt: e.StartsAt, ExpiresAt: e.ExpiresAt, Status: e.Status})
	}
	return out, nil
}
