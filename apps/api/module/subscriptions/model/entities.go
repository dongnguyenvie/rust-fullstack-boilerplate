// Package model holds the subscriptions module's entities, errors, events, catalog and constants.
package model

import (
	"encoding/json"
	"time"
)

// StoreTransaction is one store subscription bound to a member (SUB-8), table store_transactions.
// For Play, OriginalTransactionID is the purchase token.
type StoreTransaction struct {
	ID                    string          `gorm:"column:id;primaryKey"`
	UserID                string          `gorm:"column:user_id"`
	Store                 string          `gorm:"column:store"`
	ProductID             string          `gorm:"column:product_id"`
	OriginalTransactionID string          `gorm:"column:original_transaction_id"`
	TransactionID         string          `gorm:"column:transaction_id"`
	Environment           string          `gorm:"column:environment"`
	PurchasedAt           time.Time       `gorm:"column:purchased_at"`
	ExpiresAt             time.Time       `gorm:"column:expires_at"`
	AutoRenew             bool            `gorm:"column:auto_renew"`
	Status                string          `gorm:"column:status"`
	RevokedAt             *time.Time      `gorm:"column:revoked_at"`
	IsTrial               bool            `gorm:"column:is_trial"`
	OfferType             *string         `gorm:"column:offer_type"`
	Payload               json.RawMessage `gorm:"column:payload;type:jsonb"`
	CreatedAt             time.Time       `gorm:"column:created_at"`
	UpdatedAt             time.Time       `gorm:"column:updated_at"`
}

// TableName is the table of StoreTransaction.
func (StoreTransaction) TableName() string { return "store_transactions" }

// Entitlement is one plan granted to a member (SUB-4), table entitlements. Store grants have
// TransactionID; promo and referral grants do not (SUB-30).
type Entitlement struct {
	ID            string    `gorm:"column:id;primaryKey"`
	UserID        string    `gorm:"column:user_id"`
	Plan          string    `gorm:"column:plan"`
	TransactionID *string   `gorm:"column:transaction_id"`
	Source        string    `gorm:"column:source"`
	StartsAt      time.Time `gorm:"column:starts_at"`
	ExpiresAt     time.Time `gorm:"column:expires_at"`
	Status        string    `gorm:"column:status"`
	CreatedAt     time.Time `gorm:"column:created_at"`
	UpdatedAt     time.Time `gorm:"column:updated_at"`
}

// TableName is the table of Entitlement.
func (Entitlement) TableName() string { return "entitlements" }

// StoreNotification is one received store notification (SUB-12), idempotent on
// (store, notification_id), table store_notifications.
type StoreNotification struct {
	ID             string          `gorm:"column:id;primaryKey"`
	Store          string          `gorm:"column:store"`
	NotificationID string          `gorm:"column:notification_id"`
	Type           string          `gorm:"column:type"`
	Subtype        *string         `gorm:"column:subtype"`
	Payload        json.RawMessage `gorm:"column:payload;type:jsonb"`
	ReceivedAt     time.Time       `gorm:"column:received_at"`
	ProcessedAt    *time.Time      `gorm:"column:processed_at"`
	CreatedAt      time.Time       `gorm:"column:created_at"`
}

// TableName is the table of StoreNotification.
func (StoreNotification) TableName() string { return "store_notifications" }

// BalanceLedgerEntry is one movement of purchased Super Likes or Boosts (SUB-43), table
// balance_ledger_entries. Purchases and refunds are unique per (reason, store, transaction_id).
type BalanceLedgerEntry struct {
	ID            string    `gorm:"column:id;primaryKey"`
	UserID        string    `gorm:"column:user_id"`
	Kind          string    `gorm:"column:kind"`
	Reason        string    `gorm:"column:reason"`
	Delta         int       `gorm:"column:delta"`
	Store         *string   `gorm:"column:store"`
	TransactionID *string   `gorm:"column:transaction_id"`
	ProductID     *string   `gorm:"column:product_id"`
	Ref           *string   `gorm:"column:ref"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of BalanceLedgerEntry.
func (BalanceLedgerEntry) TableName() string { return "balance_ledger_entries" }

// PromoCode is a server promo code (SUB-28), table promo_codes.
type PromoCode struct {
	ID             string     `gorm:"column:id;primaryKey"`
	Code           string     `gorm:"column:code"`
	Plan           string     `gorm:"column:plan"`
	DurationDays   int        `gorm:"column:duration_days"`
	MaxRedemptions *int       `gorm:"column:max_redemptions"`
	RedeemedCount  int        `gorm:"column:redeemed_count"`
	ExpiresAt      *time.Time `gorm:"column:expires_at"`
	IsActive       bool       `gorm:"column:is_active"`
	Note           *string    `gorm:"column:note"`
	CreatedByID    *string    `gorm:"column:created_by_id"`
	CreatedAt      time.Time  `gorm:"column:created_at"`
	UpdatedAt      time.Time  `gorm:"column:updated_at"`
}

// TableName is the table of PromoCode.
func (PromoCode) TableName() string { return "promo_codes" }

// PromoRedemption is one member's use of a promo code (SUB-29), table promo_redemptions.
type PromoRedemption struct {
	ID            string    `gorm:"column:id;primaryKey"`
	PromoCodeID   string    `gorm:"column:promo_code_id"`
	UserID        string    `gorm:"column:user_id"`
	EntitlementID string    `gorm:"column:entitlement_id"`
	RedeemedAt    time.Time `gorm:"column:redeemed_at"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of PromoRedemption.
func (PromoRedemption) TableName() string { return "promo_redemptions" }

// InviteCode is a member's invite code (SUB-31), table invite_codes.
type InviteCode struct {
	ID        string    `gorm:"column:id;primaryKey"`
	UserID    string    `gorm:"column:user_id"`
	Code      string    `gorm:"column:code"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of InviteCode.
func (InviteCode) TableName() string { return "invite_codes" }

// Referral is an invitee who entered an inviter's code (SUB-32, SUB-33), table referrals.
type Referral struct {
	ID           string     `gorm:"column:id;primaryKey"`
	InviterID    string     `gorm:"column:inviter_id"`
	InviteeID    string     `gorm:"column:invitee_id"`
	Status       string     `gorm:"column:status"`
	RejectReason *string    `gorm:"column:reject_reason"`
	CreatedAt    time.Time  `gorm:"column:created_at"`
	SettledAt    *time.Time `gorm:"column:settled_at"`
}

// TableName is the table of Referral.
func (Referral) TableName() string { return "referrals" }
