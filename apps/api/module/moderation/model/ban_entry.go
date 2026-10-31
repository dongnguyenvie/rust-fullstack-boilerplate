package model

import (
	"time"
)

// BanEntry is a row of `ban_entries`: the HMAC hash of one banned identity value (ACC-70).
type BanEntry struct {
	ID        string    `gorm:"column:id;primaryKey"`
	Kind      string    `gorm:"column:kind"`
	ValueHash string    `gorm:"column:value_hash"`
	Reason    string    `gorm:"column:reason"`
	Note      *string   `gorm:"column:note"`
	UserID    *string   `gorm:"column:user_id"`
	ActionID  *string   `gorm:"column:action_id"`
	ActorID   *string   `gorm:"column:actor_id"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of BanEntry.
func (BanEntry) TableName() string { return "ban_entries" }
