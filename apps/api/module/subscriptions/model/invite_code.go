package model

import "time"

// InviteCode is a member's invite code (SUB-31), table invite_codes.
type InviteCode struct {
	ID        string    `gorm:"column:id;primaryKey"`
	UserID    string    `gorm:"column:user_id"`
	Code      string    `gorm:"column:code"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of InviteCode.
func (InviteCode) TableName() string { return "invite_codes" }
