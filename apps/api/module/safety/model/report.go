package model

import (
	"time"

	"github.com/lib/pq"

	"api/internal/enum"
)

// Report is a row of `reports` (SAF-9..17).
type Report struct {
	ID             string                  `gorm:"column:id;primaryKey"`
	ReporterID     string                  `gorm:"column:reporter_id"`
	ReportedID     string                  `gorm:"column:reported_id"`
	Reasons        pq.StringArray          `gorm:"column:reasons;type:text[]"`
	Details        *string                 `gorm:"column:details"`
	Context        enum.ReportContext      `gorm:"column:context"`
	ConversationID *string                 `gorm:"column:conversation_id"`
	Status         enum.ReportStatus       `gorm:"column:status"`
	Priority       enum.ModerationPriority `gorm:"column:priority"`
	IsLowTrust     bool                    `gorm:"column:is_low_trust"`
	Resolution     *enum.ReportResolution  `gorm:"column:resolution"`
	ResolvedByID   *string                 `gorm:"column:resolved_by_id"`
	ResolvedAt     *time.Time              `gorm:"column:resolved_at"`
	CreatedAt      time.Time               `gorm:"column:created_at"`
	UpdatedAt      time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of Report.
func (Report) TableName() string { return "reports" }
