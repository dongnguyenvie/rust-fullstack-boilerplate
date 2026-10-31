package biz

import (
	"context"
	"errors"

	"api/internal/enum"
	"api/module/subscriptions/model"
)

// SweepExpired is SUB-15: ends entitlements past their end. A store row is re-read from its store
// first so a missed renewal heals (SUB-14). Returns how many were due.
func (s *Subscriptions) SweepExpired(ctx context.Context) (int, error) {
	now := s.d.Clock.Now()
	due, err := s.store.DueEntitlements(ctx, now, model.SweepBatch)
	if err != nil {
		return 0, err
	}
	for _, e := range due {
		if e.TransactionID != nil {
			err = s.expire(ctx, e.UserID, *e.TransactionID)
		} else {
			err = s.endGrant(ctx, e.UserID, e.ID)
		}
		if err != nil {
			s.d.Log.WarnContext(ctx, "subscriptions: expiry failed", "entitlement", e.ID, "err", err)
		}
	}
	return len(due), nil
}

// endGrant is SUB-30: a promo or referral grant simply runs out.
func (s *Subscriptions) endGrant(ctx context.Context, userID, entitlementID string) error {
	before, err := s.ent.PlanFromDatabase(ctx, userID)
	if err != nil {
		return err
	}
	return s.store.InTx(ctx, func(ctx context.Context) error {
		if err := s.store.EndGrant(ctx, entitlementID, s.d.Clock.Now()); err != nil {
			return err
		}
		return s.ent.afterChange(ctx, userID, before, nil, nil)
	})
}

// expire refreshes one past-due transaction from its store, then ends what is still past due.
func (s *Subscriptions) expire(ctx context.Context, userID, transactionID string) error {
	t, err := s.store.TransactionByID(ctx, transactionID)
	if err != nil || t == nil {
		return err
	}
	// SUB-15: a pending Play purchase is left as it is.
	if err = s.refresh(ctx, t); err == nil || errors.Is(err, errPending) {
		return nil
	}
	s.d.Log.WarnContext(ctx, "subscriptions: refresh failed", "transaction", t.OriginalTransactionID, "err", err)
	before, err := s.ent.PlanFromDatabase(ctx, userID)
	if err != nil {
		return err
	}
	return s.store.InTx(ctx, func(ctx context.Context) error {
		if err := s.store.ExpireTransaction(ctx, t.ID, s.d.Clock.Now()); err != nil {
			return err
		}
		return s.ent.afterChange(ctx, userID, before, ptr(t.ProductID), ptr(t.Store))
	})
}

// errPending is a Play purchase not paid yet: nothing changes.
var errPending = errors.New("pending purchase")

// refresh re-reads one stored subscription from its store and applies it.
func (s *Subscriptions) refresh(ctx context.Context, t *model.StoreTransaction) error {
	if t.Store == string(enum.SubscriptionStorePlayStore) {
		st, err := s.d.Stores.GooglePlay.Subscription(ctx, t.OriginalTransactionID)
		if err != nil {
			return storeErr(err)
		}
		if st.Pending {
			return errPending
		}
		return s.syncPlay(ctx, t.UserID, st)
	}
	st, err := s.d.Stores.AppStore.Lookup(ctx, t.OriginalTransactionID, enum.StoreEnvironment(t.Environment))
	if err != nil {
		return storeErr(err)
	}
	return s.Apply(ctx, t.UserID, enum.SubscriptionStoreAppStore, st)
}
