package model

import (
	"time"
)

// OffensiveSendConfirmation is a row of `offensive_send_confirmations` (CHA-65): ids only.
type OffensiveSendConfirmation struct {
	ID             string    `gorm:"column:id;primaryKey"`
	UserID         string    `gorm:"column:user_id"`
	ConversationID string    `gorm:"column:conversation_id"`
	MessageID      string    `gorm:"column:message_id"`
	CreatedAt      time.Time `gorm:"column:created_at"`
}

// TableName is the table of OffensiveSendConfirmation.
func (OffensiveSendConfirmation) TableName() string { return "offensive_send_confirmations" }
