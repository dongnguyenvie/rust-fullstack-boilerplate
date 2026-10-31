package model

import "time"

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
