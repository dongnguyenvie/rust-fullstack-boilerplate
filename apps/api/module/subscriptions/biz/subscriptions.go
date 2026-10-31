package biz

import (
	"context"
	"errors"
	"time"

	"api/common/ids"
	"api/component/storeverify"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// MySubscription is SUB-4, SUB-16: the member's current plan; the free plan has no status,
// expiry or store.
type MySubscription struct {
	Plan          enum.SubscriptionTier   `json:"plan"`
	Status        *enum.EntitlementStatus `json:"status" doc:"GRACE drives the update-your-payment-method banner (SUB-16)"`
	ExpiresAt     *time.Time              `json:"expiresAt"`
	WillRenew     bool                    `json:"willRenew"`
	Store         *enum.SubscriptionStore `json:"store"`
	ManagementURL *string                 `json:"managementUrl" doc:"The store's own subscription page; the app never cancels or changes a plan itself"`
	IsTrial       bool                    `json:"isTrial" doc:"SUB-25: in a store free-trial period"`
	Source        *enum.EntitlementSource `json:"source" doc:"SUB-30: what granted the plan; null on the free plan"`
}

// SubscriptionProduct is one row of the paywall; the localised price comes from the store.
type SubscriptionProduct struct {
	ProductID    string                `json:"productId"`
	Plan         enum.SubscriptionTier `json:"plan"`
	PeriodMonths int                   `json:"periodMonths"`
}

// Subscriptions is the store side: purchases, restores, notifications, expiry and reconciliation.
type Subscriptions struct {
	store Store
	d     Deps
	ent   *Entitlements
	cons  *Consumables
}

// NewSubscriptions builds the service.
func NewSubscriptions(store Store, d Deps, ent *Entitlements, cons *Consumables) *Subscriptions {
	return &Subscriptions{store: store, d: d, ent: ent, cons: cons}
}

// Products is the paywall catalog; prices come from the store (SUB-5).
func (s *Subscriptions) Products() []SubscriptionProduct {
	out := make([]SubscriptionProduct, 0, len(model.SubscriptionProducts))
	for _, p := range model.SubscriptionProducts {
		out = append(out, SubscriptionProduct{ProductID: p.ID, Plan: p.Tier, PeriodMonths: int(p.PeriodMonths)})
	}
	return out
}

// MySubscription is the plan, status and renewal of the highest current entitlement.
func (s *Subscriptions) MySubscription(ctx context.Context, userID string) (MySubscription, error) {
	plan, err := s.ent.PlanOf(ctx, userID)
	if err != nil {
		return MySubscription{}, err
	}
	free := MySubscription{Plan: plan}
	if plan == enum.SubscriptionTierFree {
		return free, nil
	}
	row, err := s.store.CurrentEntitlement(ctx, userID, plan, s.d.Clock.Now())
	if err != nil || row == nil {
		return free, err
	}
	status := enum.EntitlementStatus(row.Status)
	// SUB-30: a promo or referral grant has no store behind it.
	if row.TransactionID == nil {
		return MySubscription{
			Plan: plan, Status: &status, ExpiresAt: ptr(row.ExpiresAt), Source: ptr(enum.EntitlementSource(row.Source)),
		}, nil
	}
	t, err := s.store.TransactionByID(ctx, *row.TransactionID)
	if err != nil || t == nil {
		return free, err
	}
	st := enum.SubscriptionStore(t.Store)
	return MySubscription{
		Plan: plan, Status: &status, ExpiresAt: ptr(row.ExpiresAt),
		WillRenew: t.AutoRenew && status == enum.EntitlementStatusActive,
		Store:     &st, ManagementURL: ptr(model.ManagementURL[st]), IsTrial: t.IsTrial,
		Source: ptr(enum.EntitlementSourceStore),
	}, nil
}

// entitlementOf is the entitlement status a store status grants.
var entitlementOf = map[enum.StoreTransactionStatus]enum.EntitlementStatus{
	enum.StoreTransactionStatusActive:  enum.EntitlementStatusActive,
	enum.StoreTransactionStatusGrace:   enum.EntitlementStatusGrace,
	enum.StoreTransactionStatusOnHold:  enum.EntitlementStatusExpired,
	enum.StoreTransactionStatusExpired: enum.EntitlementStatusExpired,
	enum.StoreTransactionStatusRevoked: enum.EntitlementStatusRevoked,
}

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

// Reconcile is SUB-14: every live subscription is re-read from its store so a missed
// notification heals. A store outage skips that subscription; the next run retries.
func (s *Subscriptions) Reconcile(ctx context.Context) (int, error) {
	count, after := 0, ""
	for {
		// On hold is included: the member may have paid since and a notification may be lost.
		page, err := s.store.LiveTransactions(ctx, after, model.ReconcilePage)
		if err != nil {
			return count, err
		}
		for i := range page {
			t := &page[i]
			if err := s.refresh(ctx, t); err != nil && !errors.Is(err, errPending) {
				s.d.Log.WarnContext(ctx, "subscriptions: reconcile failed", "store", t.Store, "transaction", t.ID, "err", err)
				continue
			}
			count++
		}
		if len(page) < model.ReconcilePage {
			return count, nil
		}
		after = page[len(page)-1].ID
	}
}

// claimNotification stores a notification once; false when it was processed or a concurrent
// delivery holds it.
func (s *Subscriptions) claimNotification(ctx context.Context, n *model.StoreNotification) (bool, error) {
	existing, err := s.store.Notification(ctx, enum.SubscriptionStore(n.Store), n.NotificationID)
	if err != nil {
		return false, err
	}
	if existing != nil {
		if existing.ProcessedAt != nil {
			return false, nil
		}
		n.ID = existing.ID
		return true, nil
	}
	err = s.store.CreateNotification(ctx, n)
	if errors.Is(err, ErrDuplicate) {
		return false, nil
	}
	return err == nil, err
}

// userFromAccountToken is the member a purchase's account token names, if they exist.
func (s *Subscriptions) userFromAccountToken(ctx context.Context, token string) (string, error) {
	if !ids.Valid(token) {
		return "", nil
	}
	a, err := s.store.Account(ctx, normaliseID(token))
	if err != nil || a == nil {
		return "", err
	}
	return normaliseID(token), nil
}
