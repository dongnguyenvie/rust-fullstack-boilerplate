package model

import (
	"time"
)

// Claim is a row of `moderation_claims` (MOD-12).
type Claim struct {
	ID          string    `gorm:"column:id;primaryKey"`
	ItemType    string    `gorm:"column:item_type"`
	ItemID      string    `gorm:"column:item_id"`
	ModeratorID string    `gorm:"column:moderator_id"`
	ExpiresAt   time.Time `gorm:"column:expires_at"`
	CreatedAt   time.Time `gorm:"column:created_at"`
	UpdatedAt   time.Time `gorm:"column:updated_at"`
}

// TableName is the table of Claim.
func (Claim) TableName() string { return "moderation_claims" }
