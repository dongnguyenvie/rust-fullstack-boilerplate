package biz

import (
	"context"
	"errors"

	"api/common/ids"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// ConsumableProduct is one pack of the store catalog; the localised price comes from the store.
type ConsumableProduct struct {
	ProductID string
	Kind      enum.ConsumableKind
	Quantity  int
}

// ConsumableBalances are SUB-43: purchased credits left.
type ConsumableBalances struct {
	SuperLikes int
	Boosts     int
}

// ConsumablesStore is what the consumables need from storage.
type ConsumablesStore interface {
	txStore
	Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error)
	Purchase(ctx context.Context, store enum.SubscriptionStore, transactionID string) (*model.BalanceLedgerEntry, error)
	// InsertLedger returns ErrDuplicate for a purchase or refund already written.
	InsertLedger(ctx context.Context, e *model.BalanceLedgerEntry) error
	// LockBalance takes the member's balance lock until the transaction of ctx ends (SUB-44).
	LockBalance(ctx context.Context, userID string, kind enum.ConsumableKind) error
}

// Consumables is SUB-42..47: purchased Super Likes and Boosts as an append-only ledger. The
// balance is the sum of the entries; purchases and refunds are unique per store transaction, so
// replays write once. It is the Balances provider of swipes and discovery.
type Consumables struct {
	store ConsumablesStore
	d     Deps
}

// NewConsumables builds the service.
func NewConsumables(store ConsumablesStore, d Deps) *Consumables {
	return &Consumables{store: store, d: d}
}

// Products is the SUB-42 catalog.
func (c *Consumables) Products() []ConsumableProduct {
	out := make([]ConsumableProduct, 0, len(model.ConsumableProducts))
	for _, p := range model.ConsumableProducts {
		out = append(out, ConsumableProduct{ProductID: p.ID, Kind: p.Kind, Quantity: p.Quantity})
	}
	return out
}

// Balance is the member's credits of kind, never below zero. It joins the transaction ctx carries.
func (c *Consumables) Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error) {
	n, err := c.store.Balance(ctx, userID, kind)
	return max(n, 0), err
}

// Balances are both kinds.
func (c *Consumables) Balances(ctx context.Context, userID string) (ConsumableBalances, error) {
	sl, err := c.Balance(ctx, userID, enum.ConsumableKindSuperLikes)
	if err != nil {
		return ConsumableBalances{}, err
	}
	b, err := c.Balance(ctx, userID, enum.ConsumableKindBoosts)
	return ConsumableBalances{SuperLikes: sl, Boosts: b}, err
}

// Spend is SUB-44: one purchased credit, under the member's balance lock; false when none is left.
// It joins the transaction ctx carries (a rolled-back swipe or Boost returns the credit).
func (c *Consumables) Spend(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) (bool, error) {
	spent := false
	err := c.store.InTx(ctx, func(ctx context.Context) error {
		if err := c.store.LockBalance(ctx, userID, kind); err != nil {
			return err
		}
		n, err := c.store.Balance(ctx, userID, kind)
		if err != nil || n <= 0 {
			return err
		}
		spent = true
		return c.store.InsertLedger(ctx, c.entry(userID, kind, enum.BalanceReasonSpend, -1, &ref))
	})
	return spent && err == nil, err
}

// Restore is SUB-45: gives a spent credit back (rewind, failed insert).
func (c *Consumables) Restore(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) error {
	return c.store.InsertLedger(ctx, c.entry(userID, kind, enum.BalanceReasonRestore, 1, &ref))
}

func (c *Consumables) entry(userID string, kind enum.ConsumableKind, reason enum.BalanceReason, delta int, ref *string) *model.BalanceLedgerEntry {
	return &model.BalanceLedgerEntry{
		ID: ids.New(), UserID: userID, Kind: string(kind), Reason: string(reason), Delta: delta, Ref: ref, CreatedAt: c.d.Clock.Now(),
	}
}

// VerifyAppStoreConsumable is SUB-42: verify a signed consumable transaction and credit it once.
func (c *Consumables) VerifyAppStoreConsumable(ctx context.Context, userID, signedTransaction string) (ConsumableBalances, error) {
	t, err := c.d.Stores.AppStore.VerifyTransaction(ctx, signedTransaction)
	if err != nil {
		return ConsumableBalances{}, storeErr(err)
	}
	pack, ok := model.ConsumableProductByID(t.ProductID)
	if !ok {
		return ConsumableBalances{}, model.ErrUnknownProduct
	}
	if t.TransactionID == "" || t.AppAccountToken == "" {
		return ConsumableBalances{}, model.ErrInvalidPurchase
	}
	if err := ownedBy(t.AppAccountToken, userID); err != nil {
		return ConsumableBalances{}, err
	}
	// A refunded transaction replayed by the device grants nothing.
	if t.RevocationDate != nil {
		return ConsumableBalances{}, model.ErrInvalidPurchase
	}
	if err := c.credit(ctx, userID, enum.SubscriptionStoreAppStore, t.TransactionID, pack); err != nil {
		return ConsumableBalances{}, err
	}
	return c.Balances(ctx, userID)
}

// VerifyPlayConsumable is SUB-42: verify a Play one-time purchase and credit it once. Pending
// purchases grant nothing yet.
func (c *Consumables) VerifyPlayConsumable(ctx context.Context, userID, productID, purchaseToken string) (ConsumableBalances, error) {
	pack, ok := model.ConsumableProductByID(productID)
	if !ok {
		return ConsumableBalances{}, model.ErrUnknownProduct
	}
	p, err := c.d.Stores.GooglePlay.Product(ctx, productID, purchaseToken)
	if err != nil {
		return ConsumableBalances{}, storeErr(err)
	}
	// 0 = purchased; 1 canceled, 2 pending.
	if p.PurchaseState != 0 {
		return ConsumableBalances{}, model.ErrInvalidPurchase
	}
	if err := ownedBy(p.AccountID, userID); err != nil {
		return ConsumableBalances{}, err
	}
	if err := c.credit(ctx, userID, enum.SubscriptionStorePlayStore, purchaseToken, pack); err != nil {
		return ConsumableBalances{}, err
	}
	return c.Balances(ctx, userID)
}

func (c *Consumables) credit(ctx context.Context, userID string, store enum.SubscriptionStore, transactionID string, pack model.ConsumableProduct) error {
	existing, err := c.store.Purchase(ctx, store, transactionID)
	if err != nil {
		return err
	}
	// SUB-8 (same rule): a store transaction belongs to exactly one member.
	if existing != nil {
		if existing.UserID != userID {
			return model.ErrPurchaseBelongsToAnotherAccount
		}
		return nil
	}
	e := c.entry(userID, pack.Kind, enum.BalanceReasonPurchase, pack.Quantity, nil)
	e.Store, e.TransactionID, e.ProductID = ptr(string(store)), &transactionID, ptr(pack.ID)
	err = c.store.InsertLedger(ctx, e)
	if !errors.Is(err, ErrDuplicate) {
		return err
	}
	// A concurrent verification won the insert; make sure it was this member's.
	winner, err := c.store.Purchase(ctx, store, transactionID)
	if err != nil {
		return err
	}
	if winner != nil && winner.UserID != userID {
		return model.ErrPurchaseBelongsToAnotherAccount
	}
	return nil
}

// refund is SUB-46: takes a refunded purchase off once; the balance may go below zero.
func (c *Consumables) refund(ctx context.Context, store enum.SubscriptionStore, transactionID string) error {
	p, err := c.store.Purchase(ctx, store, transactionID)
	if err != nil {
		return err
	}
	if p == nil {
		c.d.Log.WarnContext(ctx, "subscriptions: refund for an uncredited consumable ignored", "store", store, "transaction", transactionID)
		return nil
	}
	e := c.entry(p.UserID, enum.ConsumableKind(p.Kind), enum.BalanceReasonRefund, -p.Delta, nil)
	e.Store, e.TransactionID, e.ProductID = ptr(string(store)), &transactionID, p.ProductID
	if err := c.store.InsertLedger(ctx, e); err != nil && !errors.Is(err, ErrDuplicate) {
		return err
	}
	return nil
}
