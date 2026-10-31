package model

import (
	"encoding/json"
	"time"
)

// ReportSnapshot is a row of `report_snapshots`: the immutable evidence of one filing (SAF-34).
type ReportSnapshot struct {
	ID              string          `gorm:"column:id;primaryKey"`
	ReportID        string          `gorm:"column:report_id"`
	ProfileSnapshot json.RawMessage `gorm:"column:profile_snapshot;type:jsonb"`
	ChatSnapshot    json.RawMessage `gorm:"column:chat_snapshot;type:jsonb"`
	CreatedAt       time.Time       `gorm:"column:created_at"`
}

// TableName is the table of ReportSnapshot.
func (ReportSnapshot) TableName() string { return "report_snapshots" }
