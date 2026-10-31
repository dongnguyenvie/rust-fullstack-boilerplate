package model

import (
	"time"
)

// ReportSnapshot is a row of `report_snapshots`: the evidence of a report, immutable.
type ReportSnapshot struct {
	ID              string    `gorm:"column:id;primaryKey"`
	ReportID        string    `gorm:"column:report_id"`
	ProfileSnapshot *string   `gorm:"column:profile_snapshot;type:jsonb"`
	ChatSnapshot    *string   `gorm:"column:chat_snapshot;type:jsonb"`
	CreatedAt       time.Time `gorm:"column:created_at"`
}

// TableName is the table of ReportSnapshot.
func (ReportSnapshot) TableName() string { return "report_snapshots" }
