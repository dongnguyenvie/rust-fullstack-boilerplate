package model

import "time"

// Conversation is the one conversation of a match (table conversations).
type Conversation struct {
	ID            string `gorm:"primaryKey"`
	MatchID       string
	LastMessageAt *time.Time
	LastMessageID *string
	CreatedAt     time.Time
	ClosedAt      *time.Time
	UpdatedAt     time.Time
}

// TableName is the table of the entity.
func (Conversation) TableName() string { return "conversations" }
