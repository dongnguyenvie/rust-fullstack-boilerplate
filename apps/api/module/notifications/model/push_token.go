package model

import (
	"time"

	"api/internal/enum"
)

// PushToken is one Expo token of one device of one member (table push_tokens).
type PushToken struct {
	ID         string `gorm:"primaryKey"`
	UserID     string
	DeviceID   string
	Token      string
	Platform   enum.DevicePlatform
	Locale     string
	CreatedAt  time.Time
	LastSeenAt time.Time
	DisabledAt *time.Time
}

// TableName is the table of the entity.
func (PushToken) TableName() string { return "push_tokens" }
