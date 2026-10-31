package model

import (
	"time"

	"api/internal/enum"
)

// Action is a row of `moderation_actions`: a sanction or content action, kept 5 years (MOD-26).
type Action struct {
	ID             string                    `gorm:"column:id;primaryKey"`
	UserID         string                    `gorm:"column:user_id"`
	Type           enum.ModerationActionType `gorm:"column:type"`
	Field          *enum.ClearableField      `gorm:"column:field"`
	Reason         string                    `gorm:"column:reason"`
	Note           string                    `gorm:"column:note"`
	ExpiresAt      *time.Time                `gorm:"column:expires_at"`
	ActorID        *string                   `gorm:"column:actor_id"`
	ReportID       *string                   `gorm:"column:report_id"`
	AcknowledgedAt *time.Time                `gorm:"column:acknowledged_at"`
	CreatedAt      time.Time                 `gorm:"column:created_at"`
}

// TableName is the table of Action.
func (Action) TableName() string { return "moderation_actions" }
