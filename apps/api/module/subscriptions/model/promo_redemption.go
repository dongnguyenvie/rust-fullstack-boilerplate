package model

import "time"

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
