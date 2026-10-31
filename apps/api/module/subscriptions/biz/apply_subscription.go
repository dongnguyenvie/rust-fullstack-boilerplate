package biz

import (
	"context"
	"errors"

	"api/common/ids"
	"api/component/storeverify"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// Apply upserts the transaction and the entitlement it grants, then announces started / ended.
func (s *Subscriptions) Apply(ctx context.Context, userID string, store enum.SubscriptionStore, st storeverify.Subscription) error {
	product, ok := model.SubscriptionProductByID(st.ProductID)
	if !ok {
		return model.ErrUnknownProduct
	}
	before, err := s.ent.PlanFromDatabase(ctx, userID)
	if err != nil {
		return err
	}
	return s.store.InTx(ctx, func(ctx context.Context) error {
		err := s.write(ctx, userID, store, st, product.Tier)
		if errors.Is(err, ErrDuplicate) {
			// A concurrent verification inserted the same subscription first; the second pass (a
			// new savepoint) updates it.
			err = s.write(ctx, userID, store, st, product.Tier)
		}
		if err != nil {
			return err
		}
		return s.ent.afterChange(ctx, userID, before, ptr(st.ProductID), ptr(string(store)))
	})
}

func (s *Subscriptions) write(ctx context.Context, userID string, store enum.SubscriptionStore, st storeverify.Subscription, plan enum.SubscriptionTier) error {
	now := s.d.Clock.Now()
	end := st.ExpiresAt
	switch st.Status {
	case enum.StoreTransactionStatusGrace:
		if st.GraceExpiresAt != nil {
			end = *st.GraceExpiresAt
		}
	case enum.StoreTransactionStatusRevoked:
		end = now
		if st.RevokedAt != nil {
			end = *st.RevokedAt
		}
	}
	var offer *string
	if st.OfferType != nil {
		offer = ptr(string(*st.OfferType))
	}
	payload := st.Payload
	if len(payload) == 0 {
		payload = []byte("{}")
	}
	return s.store.InTx(ctx, func(ctx context.Context) error {
		t, err := s.store.TransactionByOriginal(ctx, store, st.OriginalTransactionID)
		if err != nil {
			return err
		}
		// SUB-8: one store subscription belongs to exactly one member.
		if t != nil && t.UserID != userID {
			return model.ErrPurchaseBelongsToAnotherAccount
		}
		create := t == nil
		if create {
			t = &model.StoreTransaction{
				ID: ids.New(), UserID: userID, Store: string(store), OriginalTransactionID: st.OriginalTransactionID, CreatedAt: now,
			}
		}
		t.ProductID, t.TransactionID, t.Environment = st.ProductID, st.TransactionID, string(st.Environment)
		t.PurchasedAt, t.ExpiresAt, t.AutoRenew, t.Status = st.PurchasedAt, st.ExpiresAt, st.AutoRenew, string(st.Status)
		t.RevokedAt, t.IsTrial, t.OfferType, t.Payload, t.UpdatedAt = st.RevokedAt, st.IsTrial, offer, payload, now
		if create {
			err = s.store.CreateTransaction(ctx, t)
		} else {
			err = s.store.UpdateTransaction(ctx, t)
		}
		if err != nil {
			return err
		}
		return s.store.UpsertStoreEntitlement(ctx, &model.Entitlement{
			ID: ids.New(), UserID: userID, Plan: string(plan), TransactionID: &t.ID, Source: string(enum.EntitlementSourceStore),
			StartsAt: st.PurchasedAt, ExpiresAt: end, Status: string(entitlementOf[st.Status]), CreatedAt: now, UpdatedAt: now,
		})
	})
}
