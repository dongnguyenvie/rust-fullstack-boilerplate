// Package storeverify talks to the stores for in-app purchases (subscriptions module): the App
// Store (signed JWS transactions and notifications, App Store Server API) and Google Play
// (Android Publisher API, Real-time Developer Notifications over Pub/Sub push). Implementations:
// appstore/, googleplay/. Without credentials a driver answers ErrUnavailable.
package storeverify

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"api/internal/enum"
)

var (
	// ErrInvalid is a purchase the store does not vouch for: a forged or unsigned payload, another
	// app's, or a token the store does not know.
	ErrInvalid = errors.New("storeverify: invalid purchase")
	// ErrUnavailable is a store that cannot be asked now: not configured, or an outage.
	ErrUnavailable = errors.New("storeverify: store unavailable")
)

// Subscription is one store subscription as the store reports it now, in our vocabulary.
type Subscription struct {
	ProductID             string
	OriginalTransactionID string
	TransactionID         string
	Environment           enum.StoreEnvironment
	// AccountToken is the appAccountToken / obfuscatedExternalAccountId set at purchase: the
	// member id (SUB-9); empty when none was set.
	AccountToken string
	PurchasedAt  time.Time
	ExpiresAt    time.Time
	AutoRenew    bool
	Status       enum.StoreTransactionStatus
	// GraceExpiresAt is the end of the billing grace period while Status is GRACE.
	GraceExpiresAt *time.Time
	RevokedAt      *time.Time
	// IsTrial is a free-trial introductory period (SUB-25).
	IsTrial   bool
	OfferType *enum.StoreOfferType
	// Payload is what the store returned, stored on the transaction row (revenue reads the price).
	Payload json.RawMessage
	// LinkedPurchaseToken is the Play purchase this one replaces (upgrade, downgrade, resubscribe).
	LinkedPurchaseToken string
	// Acknowledged is a Play purchase already acknowledged.
	Acknowledged bool
	// Pending is a Play purchase not paid yet (slow payment methods): it grants nothing.
	Pending bool
}

// AppTransaction is a verified App Store signed transaction (JWSTransactionDecodedPayload).
type AppTransaction struct {
	TransactionID         string
	OriginalTransactionID string
	ProductID             string
	AppAccountToken       string
	Environment           enum.StoreEnvironment
	PurchaseDate          *time.Time
	ExpiresDate           *time.Time
	RevocationDate        *time.Time
	// OfferType is Apple's offerType (1 introductory, 2 promotional, 3 offer code); 0 none.
	OfferType         int
	OfferDiscountType string
	// Raw is the decoded payload.
	Raw json.RawMessage
}

// AppNotification is a verified App Store Server Notification v2.
type AppNotification struct {
	NotificationUUID      string
	Type                  string
	Subtype               string
	SignedTransactionInfo string
	SignedRenewalInfo     string
	// Raw is the decoded payload.
	Raw json.RawMessage
}

// AppStore is the Apple side of SUB-7, SUB-12, SUB-13.
type AppStore interface {
	// VerifyTransaction checks the signature chain of a signed transaction (JWS) against the
	// Apple roots and the bundle id, then decodes it.
	VerifyTransaction(ctx context.Context, signed string) (AppTransaction, error)
	// VerifyNotification does the same for a notification's signedPayload.
	VerifyNotification(ctx context.Context, signedPayload string) (AppNotification, error)
	// CurrentState is the subscription of t as the App Store Server API reports it now. Without
	// API credentials it is derived from t (and the signed renewal info, if any), still verified.
	CurrentState(ctx context.Context, t AppTransaction, signedRenewal string) (Subscription, error)
	// Lookup is CurrentState from a stored original transaction id (SUB-14 reconciliation).
	Lookup(ctx context.Context, originalTransactionID string, env enum.StoreEnvironment) (Subscription, error)
}

// PlayProduct is a Play one-time product purchase (SUB-42).
type PlayProduct struct {
	// PurchaseState is 0 purchased, 1 canceled, 2 pending.
	PurchaseState int64
	OrderID       string
	AccountID     string
}

// GooglePlay is the Google side of SUB-7, SUB-12, SUB-13, SUB-42.
type GooglePlay interface {
	// PackageName is the app's package; a notification for another one is ignored.
	PackageName() string
	// VerifyPush checks the Pub/Sub push JWT (Authorization header): Google-signed, for the
	// configured audience and service account.
	VerifyPush(ctx context.Context, authorization string) bool
	// Subscription is the subscription of purchaseToken as Play reports it now.
	Subscription(ctx context.Context, purchaseToken string) (Subscription, error)
	// Product is a one-time product purchase as Play reports it now.
	Product(ctx context.Context, productID, purchaseToken string) (PlayProduct, error)
	// Acknowledge must happen within 3 days or Play refunds the purchase.
	Acknowledge(ctx context.Context, productID, purchaseToken string) error
}

// Stores are both drivers.
type Stores struct {
	AppStore   AppStore
	GooglePlay GooglePlay
}
