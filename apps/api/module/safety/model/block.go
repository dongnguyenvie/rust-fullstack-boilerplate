package model

import (
	"time"
)

// Block is a row of `blocks` (SAF-1..8). There is no unblock; rows go with the account purge.
type Block struct {
	ID        string    `gorm:"column:id;primaryKey"`
	BlockerID string    `gorm:"column:blocker_id"`
	BlockedID string    `gorm:"column:blocked_id"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of Block.
func (Block) TableName() string { return "blocks" }
