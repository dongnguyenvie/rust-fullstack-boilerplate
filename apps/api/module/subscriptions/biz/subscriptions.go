package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/subscriptions/model"
)

// MySubscription is SUB-4, SUB-16: the member's current plan; the free plan has no status,
// expiry or store.
type MySubscription struct {
	Plan          enum.SubscriptionTier
	Status        *enum.EntitlementStatus
	ExpiresAt     *time.Time
	WillRenew     bool
	Store         *enum.SubscriptionStore
	ManagementURL *string
	IsTrial       bool
	Source        *enum.EntitlementSource
}

// SubscriptionProduct is one row of the paywall; the localised price comes from the store.
type SubscriptionProduct struct {
	ProductID    string
	Plan         enum.SubscriptionTier
	PeriodMonths int
}

// SubscriptionsStore is what the store side needs from storage.
type SubscriptionsStore interface {
	txStore
	// CurrentEntitlement is the current entitlement of plan with the latest end (any plan when empty).
	CurrentEntitlement(ctx context.Context, userID string, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error)
	// UpsertStoreEntitlement writes the entitlement of e.TransactionID (plan, end, status on conflict).
	UpsertStoreEntitlement(ctx context.Context, e *model.Entitlement) error
	DueEntitlements(ctx context.Context, now time.Time, limit int) ([]model.Entitlement, error)
	// EndGrant expires an ACTIVE grant past its end.
	EndGrant(ctx context.Context, id string, now time.Time) error

	TransactionByID(ctx context.Context, id string) (*model.StoreTransaction, error)
	TransactionByOriginal(ctx context.Context, store enum.SubscriptionStore, originalID string) (*model.StoreTransaction, error)
	CreateTransaction(ctx context.Context, t *model.StoreTransaction) error
	// UpdateTransaction sets the columns of a store subscription that a verification or a
	// notification changes (never the owner, the store or the original id).
	UpdateTransaction(ctx context.Context, t *model.StoreTransaction) error
	// ExpireTransaction marks the transaction EXPIRED and its entitlements past their end EXPIRED.
	ExpireTransaction(ctx context.Context, id string, now time.Time) error
	// EndTransaction marks the transaction EXPIRED without renewal and ends its entitlements now.
	EndTransaction(ctx context.Context, id string, now time.Time) error
	// LiveTransactions are ACTIVE / GRACE / ON_HOLD transactions after afterID, by id.
	LiveTransactions(ctx context.Context, afterID string, limit int) ([]model.StoreTransaction, error)

	Notification(ctx context.Context, store enum.SubscriptionStore, notificationID string) (*model.StoreNotification, error)
	// CreateNotification returns ErrDuplicate when a concurrent delivery stored it first.
	CreateNotification(ctx context.Context, n *model.StoreNotification) error
	MarkNotificationProcessed(ctx context.Context, id string, now time.Time) error
}

// Subscriptions is the store side: purchases, restores, notifications, expiry and reconciliation.
type Subscriptions struct {
	store SubscriptionsStore
	d     Deps
	ent   *Entitlements
	cons  *Consumables
}

// NewSubscriptions builds the service.
func NewSubscriptions(store SubscriptionsStore, d Deps, ent *Entitlements, cons *Consumables) *Subscriptions {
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
