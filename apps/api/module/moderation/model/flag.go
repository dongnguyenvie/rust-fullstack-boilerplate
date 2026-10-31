package model

import (
	"time"

	"api/internal/enum"
)

// Flag is the moderation view of a row of `user_flags` (safety raises it, the queue dismisses it).
type Flag struct {
	ID         string                  `gorm:"column:id;primaryKey"`
	UserID     string                  `gorm:"column:user_id"`
	Type       enum.UserFlagType       `gorm:"column:type"`
	Priority   enum.ModerationPriority `gorm:"column:priority"`
	Details    *string                 `gorm:"column:details;type:jsonb"`
	Resolution *string                 `gorm:"column:resolution"`
	CreatedAt  time.Time               `gorm:"column:created_at"`
	ResolvedAt *time.Time              `gorm:"column:resolved_at"`
	UpdatedAt  time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of Flag.
func (Flag) TableName() string { return "user_flags" }
