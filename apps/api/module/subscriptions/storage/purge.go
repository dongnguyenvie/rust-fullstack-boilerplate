package storage

import (
	"context"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/module/subscriptions/model"
)

// Purge implements biz.Store.
func (s *Store) Purge(ctx context.Context, userID string) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		for _, q := range []*gorm.DB{
			db.Where("user_id = ?", userID).Delete(&model.Entitlement{}),
			db.Where("user_id = ?", userID).Delete(&model.StoreTransaction{}),
			db.Where("user_id = ?", userID).Delete(&model.BalanceLedgerEntry{}),
			db.Where("user_id = ?", userID).Delete(&model.InviteCode{}),
			db.Where("inviter_id = ? OR invitee_id = ?", userID, userID).Delete(&model.Referral{}),
			db.Where("user_id = ?", userID).Delete(&model.PromoRedemption{}),
		} {
			if q.Error != nil {
				return q.Error
			}
		}
		return nil
	})
}
