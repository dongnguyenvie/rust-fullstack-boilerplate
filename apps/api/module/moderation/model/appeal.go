package model

import (
	"time"

	"api/internal/enum"
)

// Appeal is a row of `ban_appeals` (MOD-80..90).
type Appeal struct {
	ID           string            `gorm:"column:id;primaryKey"`
	UserID       string            `gorm:"column:user_id"`
	ActionID     string            `gorm:"column:action_id"`
	SanctionType string            `gorm:"column:sanction_type"`
	Message      string            `gorm:"column:message"`
	Locale       string            `gorm:"column:locale"`
	Status       enum.AppealStatus `gorm:"column:status"`
	Note         *string           `gorm:"column:note"`
	DecidedByID  *string           `gorm:"column:decided_by_id"`
	DecidedAt    *time.Time        `gorm:"column:decided_at"`
	IP           *string           `gorm:"column:ip"`
	CreatedAt    time.Time         `gorm:"column:created_at"`
	UpdatedAt    time.Time         `gorm:"column:updated_at"`
}

// TableName is the table of Appeal.
func (Appeal) TableName() string { return "ban_appeals" }
