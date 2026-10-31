package model

import (
	"time"
)

// Delivery is one email of a campaign to one member (table campaign_deliveries).
type Delivery struct {
	ID         string `gorm:"primaryKey"`
	CampaignID string
	UserID     string
	Locale     string
	Status     string
	MessageID  *string
	SentAt     *time.Time
	OpenedAt   *time.Time
	CreatedAt  time.Time
}

// TableName is the table of the entity.
func (Delivery) TableName() string { return "campaign_deliveries" }
