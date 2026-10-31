package model

import "time"

// Conversation is the one conversation of a pair of members (table conversations, CHA-124): the
// lower and the higher member id, unique together.
type Conversation struct {
	ID            string `gorm:"primaryKey"`
	UserLowID     string
	UserHighID    string
	LastMessageAt *time.Time
	LastMessageID *string
	CreatedAt     time.Time
	ClosedAt      *time.Time
	UpdatedAt     time.Time
}

// TableName is the table of the entity.
func (Conversation) TableName() string { return "conversations" }
