package model

import (
	"time"

	"api/internal/enum"
)

// Campaign is a marketing campaign (table campaigns).
type Campaign struct {
	ID             string `gorm:"primaryKey"`
	Name           string
	Segment        enum.CampaignSegment
	Status         enum.CampaignStatus
	SubjectEn      string
	SubjectVi      string
	PreviewEn      string
	PreviewVi      string
	BodyEn         string
	BodyVi         string
	CtaLabelEn     *string
	CtaLabelVi     *string
	CtaURL         *string `gorm:"column:cta_url"`
	ScheduledAt    *time.Time
	StartedAt      *time.Time
	FinishedAt     *time.Time
	DispatchJobID  *string `gorm:"column:dispatch_job_id"`
	RecipientCount int
	CreatedByID    *string `gorm:"column:created_by_id"`
	CreatedAt      time.Time
	UpdatedAt      time.Time
}

// TableName is the table of the entity.
func (Campaign) TableName() string { return "campaigns" }

// CampaignStats are the counts of a campaign's deliveries (MKT-18).
type CampaignStats struct {
	Recipients int
	Queued     int
	Sent       int
	Skipped    int
	Failed     int
	Opened     int
}
