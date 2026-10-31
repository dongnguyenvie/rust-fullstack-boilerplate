// Package storeverify verifies in-app purchases with the stores (subscriptions module): App Store
// Server API and Google Play Developer API, plus their server notifications. Interface only; the
// implementations come with HF-3 subscriptions.
package storeverify

import (
	"context"
	"time"

	"api/internal/enum"
)

// Purchase is what a client sends after a store purchase.
type Purchase struct {
	Store enum.SubscriptionStore
	// ProductID is the store product id.
	ProductID string
	// Token is the App Store transaction id / signed transaction or the Play purchase token.
	Token string
}

// Transaction is a verified store transaction.
type Transaction struct {
	Store                 enum.SubscriptionStore
	Environment           enum.StoreEnvironment
	ProductID             string
	TransactionID         string
	OriginalTransactionID string
	Status                enum.StoreTransactionStatus
	PurchasedAt           time.Time
	ExpiresAt             *time.Time
	AutoRenew             bool
	OfferType             *enum.StoreOfferType
	// AppAccountToken ties the purchase to a member (App Store appAccountToken / Play obfuscated account id).
	AppAccountToken string
}

// Notification is a decoded store server notification (App Store Server Notifications v2, Play
// Real-time Developer Notifications).
type Notification struct {
	Store       enum.SubscriptionStore
	Type        string
	Subtype     string
	Transaction *Transaction
}

// Verifier talks to one store.
type Verifier interface {
	Verify(ctx context.Context, p Purchase) (Transaction, error)
	// DecodeNotification verifies the signature of a notification body and decodes it.
	DecodeNotification(ctx context.Context, body []byte) (Notification, error)
}
