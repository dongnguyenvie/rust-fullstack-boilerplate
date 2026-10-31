package model

import (
	"time"

	"github.com/lib/pq"
)

// Verification is a row of `verification_requests` (MOD-60..69).
type Verification struct {
	ID              string         `gorm:"column:id;primaryKey"`
	UserID          string         `gorm:"column:user_id"`
	Pose            string         `gorm:"column:pose"`
	Status          string         `gorm:"column:status"`
	Method          *string        `gorm:"column:method"`
	FileID          *string        `gorm:"column:file_id"`
	StorageKey      *string        `gorm:"column:storage_key"`
	Bucket          *string        `gorm:"column:bucket"`
	PhotoIDs        pq.StringArray `gorm:"column:photo_ids;type:text[]"`
	Provider        *string        `gorm:"column:provider"`
	Similarity      *float64       `gorm:"column:similarity"`
	FaceCount       *int           `gorm:"column:face_count"`
	Reason          *string        `gorm:"column:reason"`
	ReviewedByID    *string        `gorm:"column:reviewed_by_id"`
	SubmittedAt     *time.Time     `gorm:"column:submitted_at"`
	DecidedAt       *time.Time     `gorm:"column:decided_at"`
	SelfieDeletedAt *time.Time     `gorm:"column:selfie_deleted_at"`
	CreatedAt       time.Time      `gorm:"column:created_at"`
	UpdatedAt       time.Time      `gorm:"column:updated_at"`
}

// TableName is the table of Verification.
func (Verification) TableName() string { return "verification_requests" }
