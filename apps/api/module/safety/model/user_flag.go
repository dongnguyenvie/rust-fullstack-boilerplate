package model

import (
	"encoding/json"
	"time"

	"api/internal/enum"
)

// UserFlag is a row of `user_flags`: one unresolved per member and type (SAF-38).
type UserFlag struct {
	ID         string                  `gorm:"column:id;primaryKey"`
	UserID     string                  `gorm:"column:user_id"`
	Type       enum.UserFlagType       `gorm:"column:type"`
	Priority   enum.ModerationPriority `gorm:"column:priority"`
	Details    json.RawMessage         `gorm:"column:details;type:jsonb"`
	Resolution *string                 `gorm:"column:resolution"`
	CreatedAt  time.Time               `gorm:"column:created_at"`
	ResolvedAt *time.Time              `gorm:"column:resolved_at"`
	UpdatedAt  time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of UserFlag.
func (UserFlag) TableName() string { return "user_flags" }
