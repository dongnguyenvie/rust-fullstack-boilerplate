package model

import "time"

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
