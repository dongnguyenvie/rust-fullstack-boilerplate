package model

import "time"

// Referral is an invitee who entered an inviter's code (SUB-32, SUB-33), table referrals.
type Referral struct {
	ID           string     `gorm:"column:id;primaryKey"`
	InviterID    string     `gorm:"column:inviter_id"`
	InviteeID    string     `gorm:"column:invitee_id"`
	Status       string     `gorm:"column:status"`
	RejectReason *string    `gorm:"column:reject_reason"`
	CreatedAt    time.Time  `gorm:"column:created_at"`
	SettledAt    *time.Time `gorm:"column:settled_at"`
}

// TableName is the table of Referral.
func (Referral) TableName() string { return "referrals" }
