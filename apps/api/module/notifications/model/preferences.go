package model

import (
	"time"

	"api/internal/enum"
)

// Preferences are the per-type toggles of a member (table notification_preferences, NTF-13).
type Preferences struct {
	UserID         string `gorm:"primaryKey"`
	NewMatch       bool
	NewMessage     bool
	SuperLike      bool
	AccountUpdates bool
	UpdatedAt      time.Time
	CreatedAt      time.Time
}

// TableName is the table of the entity.
func (Preferences) TableName() string { return "notification_preferences" }

// DefaultPreferences are the toggles of a member who never changed them.
func DefaultPreferences(userID string) Preferences {
	return Preferences{UserID: userID, NewMatch: true, NewMessage: true, SuperLike: true, AccountUpdates: true}
}

// Enabled reports whether the toggle that governs a notification type is on.
func (p Preferences) Enabled(t enum.NotificationType) bool {
	switch t {
	case enum.NotificationTypeNewMatch, enum.NotificationTypeMatchExpiring:
		return p.NewMatch
	case enum.NotificationTypeNewMessage, enum.NotificationTypeIncomingCall, enum.NotificationTypeMissedCall:
		return p.NewMessage
	case enum.NotificationTypeSuperLike:
		return p.SuperLike
	case enum.NotificationTypeVerificationDecided:
		return p.AccountUpdates
	}
	return true
}
