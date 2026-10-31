// Package biz is the subscriptions use cases: entitlements (SUB-4), store purchases and
// notifications (SUB-7..17), consumables (SUB-42..47), promo codes (SUB-28..30) and invites
// (SUB-31..35).
package biz

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/cache"
	"api/component/observability"
	"api/component/pubsub"
	"api/component/storeverify"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// ErrDuplicate is returned by the store when a unique key already exists.
var ErrDuplicate = errors.New("duplicate")

// PlanRow is one current (ACTIVE / GRACE, not ended) entitlement.
type PlanRow struct {
	Plan      enum.SubscriptionTier
	ExpiresAt time.Time
}

// Account is what referrals read about a member (users table).
type Account struct {
	Status                enum.MemberStatus
	IsActive              bool
	Deleted               bool
	CreatedAt             time.Time
	OnboardingCompletedAt *time.Time
}

// PlanCount is ACTIVE_SUBSCRIPTIONS for one plan.
type PlanCount struct {
	Plan  string
	Value int
}

// RevenueRow is REVENUE for one store and currency; Currency or Value nil = unpriced rows.
type RevenueRow struct {
	Store    string
	Currency *string
	Value    *float64
	Count    int
}

// Store is the module's persistence. Every method joins the transaction ctx carries (InTx).
type Store interface {
	// InTx runs fn in a transaction; ctx passed to fn carries it.
	InTx(ctx context.Context, fn func(ctx context.Context) error) error

	// Entitlements.
	CurrentPlans(ctx context.Context, userID string, now time.Time) ([]PlanRow, error)
	// CurrentEntitlement is the current entitlement of plan with the latest end (any plan when empty).
	CurrentEntitlement(ctx context.Context, userID string, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error)
	CreateEntitlement(ctx context.Context, e *model.Entitlement) error
	// UpsertStoreEntitlement writes the entitlement of e.TransactionID (plan, end, status on conflict).
	UpsertStoreEntitlement(ctx context.Context, e *model.Entitlement) error
	ExtendEntitlement(ctx context.Context, id string, expiresAt, now time.Time) error
	// RunningGrant is the ACTIVE grant of source and plan with the latest end, or nil.
	RunningGrant(ctx context.Context, userID string, source enum.EntitlementSource, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error)
	DueEntitlements(ctx context.Context, now time.Time, limit int) ([]model.Entitlement, error)
	// EndGrant expires an ACTIVE grant past its end.
	EndGrant(ctx context.Context, id string, now time.Time) error

	// Store transactions.
	TransactionByID(ctx context.Context, id string) (*model.StoreTransaction, error)
	TransactionByOriginal(ctx context.Context, store enum.SubscriptionStore, originalID string) (*model.StoreTransaction, error)
	CreateTransaction(ctx context.Context, t *model.StoreTransaction) error
	UpdateTransaction(ctx context.Context, t *model.StoreTransaction) error
	// ExpireTransaction marks the transaction EXPIRED and its entitlements past their end EXPIRED.
	ExpireTransaction(ctx context.Context, id string, now time.Time) error
	// EndTransaction marks the transaction EXPIRED without renewal and ends its entitlements now.
	EndTransaction(ctx context.Context, id string, now time.Time) error
	// LiveTransactions are ACTIVE / GRACE / ON_HOLD transactions after afterID, by id.
	LiveTransactions(ctx context.Context, afterID string, limit int) ([]model.StoreTransaction, error)

	// Store notifications.
	Notification(ctx context.Context, store enum.SubscriptionStore, notificationID string) (*model.StoreNotification, error)
	// CreateNotification returns ErrDuplicate when a concurrent delivery stored it first.
	CreateNotification(ctx context.Context, n *model.StoreNotification) error
	MarkNotificationProcessed(ctx context.Context, id string, now time.Time) error

	// Consumables ledger.
	Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error)
	Purchase(ctx context.Context, store enum.SubscriptionStore, transactionID string) (*model.BalanceLedgerEntry, error)
	// InsertLedger returns ErrDuplicate for a purchase or refund already written.
	InsertLedger(ctx context.Context, e *model.BalanceLedgerEntry) error
	// LockBalance takes the member's balance lock until the transaction of ctx ends (SUB-44).
	LockBalance(ctx context.Context, userID string, kind enum.ConsumableKind) error

	// Promo codes.
	PromoByCode(ctx context.Context, code string) (*model.PromoCode, error)
	// TakePromo counts one redemption if the code is active and below its maximum.
	TakePromo(ctx context.Context, id string, now time.Time) (bool, error)
	CreateRedemption(ctx context.Context, r *model.PromoRedemption) error
	ListPromos(ctx context.Context, limit int) ([]model.PromoCode, error)
	CreatePromo(ctx context.Context, p *model.PromoCode) error
	// SetPromoActive returns the updated code, or nil when there is none.
	SetPromoActive(ctx context.Context, id string, active bool, now time.Time) (*model.PromoCode, error)

	// Invites and referrals.
	InviteCodeOf(ctx context.Context, userID string) (*model.InviteCode, error)
	InviteByCode(ctx context.Context, code string) (*model.InviteCode, error)
	CreateInviteCode(ctx context.Context, c *model.InviteCode) error
	CountReferrals(ctx context.Context, inviterID string, status enum.ReferralStatus) (int, error)
	ReferralOf(ctx context.Context, inviteeID string) (*model.Referral, error)
	CreateReferral(ctx context.Context, r *model.Referral) error
	PendingReferrals(ctx context.Context, limit int) ([]model.Referral, error)
	// ClaimReferral moves a PENDING referral to REWARDED; false when another run did.
	ClaimReferral(ctx context.Context, id string, now time.Time) (bool, error)
	ReopenReferral(ctx context.Context, id string) error
	CloseReferral(ctx context.Context, id string, status enum.ReferralStatus, reason *string, now time.Time) error

	// Members (users and sessions tables, read only).
	Account(ctx context.Context, userID string) (*Account, error)
	// SharesDevice is SUB-35: the two members ever signed in on the same device id.
	SharesDevice(ctx context.Context, a, b string) (bool, error)

	// Purge removes the member's subscription data (ACC-61).
	Purge(ctx context.Context, userID string) error

	// Admin.
	// PaidUserIDs are members with a current entitlement of tier (any paid tier when empty).
	PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier, now time.Time) ([]string, error)
	ActiveSubscriptions(ctx context.Context, dayEnd time.Time) ([]PlanCount, error)
	Revenue(ctx context.Context, start, end time.Time) ([]RevenueRow, error)
}

// Passports sends a passporting member home when the paid plan ends (DIS-115, users module).
type Passports interface {
	ClearPassport(ctx context.Context, userID string) error
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock     clock.Clock
	Log       *slog.Logger
	Cache     cache.Cache
	PubSub    pubsub.PubSub
	Analytics observability.Analytics
	Stores    storeverify.Stores
	Passports Passports
	// PublicWebURL is the origin of invite links (SUB-31).
	PublicWebURL string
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

func publish(ctx context.Context, d Deps, topic string, payload any) {
	raw, err := json.Marshal(payload)
	if err == nil {
		err = d.PubSub.Publish(ctx, topic, raw)
	}
	if err != nil {
		d.Log.WarnContext(ctx, "subscriptions: event not published", "topic", topic, "err", err)
	}
}

func ptr[T any](v T) *T { return &v }
