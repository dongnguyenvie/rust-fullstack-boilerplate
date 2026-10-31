package model

import (
	"encoding/json"
	"time"
)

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
