package model

import "time"

// Member is one of the two members of a conversation (table conversation_members).
type Member struct {
	ConversationID    string `gorm:"primaryKey"`
	UserID            string `gorm:"primaryKey"`
	LastReadMessageID *string
	LastReadAt        *time.Time
	VideoCallsEnabled bool
	CreatedAt         time.Time
}

// TableName is the table of the entity.
func (Member) TableName() string { return "conversation_members" }
