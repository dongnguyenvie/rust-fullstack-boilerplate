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
