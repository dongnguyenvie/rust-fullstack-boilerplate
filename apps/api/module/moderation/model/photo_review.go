package model

import (
	"time"

	"api/internal/enum"
)

// PhotoReview is a row of `photo_reviews`: one screening of a profile photo, chat photo or video.
type PhotoReview struct {
	ID            string                  `gorm:"column:id;primaryKey"`
	Kind          enum.PhotoReviewKind    `gorm:"column:kind"`
	PhotoID       *string                 `gorm:"column:photo_id"`
	VideoID       *string                 `gorm:"column:video_id"`
	MessageID     *string                 `gorm:"column:message_id"`
	UserID        string                  `gorm:"column:user_id"`
	StorageKey    string                  `gorm:"column:storage_key"`
	Bucket        string                  `gorm:"column:bucket"`
	Status        enum.PhotoReviewStatus  `gorm:"column:status"`
	Priority      enum.ModerationPriority `gorm:"column:priority"`
	Provider      string                  `gorm:"column:provider"`
	Labels        *string                 `gorm:"column:labels;type:jsonb"`
	TopConfidence *float64                `gorm:"column:top_confidence"`
	Reason        *string                 `gorm:"column:reason"`
	ReviewedByID  *string                 `gorm:"column:reviewed_by_id"`
	ReviewedAt    *time.Time              `gorm:"column:reviewed_at"`
	Phash         *string                 `gorm:"column:phash"`
	FaceCount     *int                    `gorm:"column:face_count"`
	HeldKey       *string                 `gorm:"column:held_key"`
	HeldBucket    *string                 `gorm:"column:held_bucket"`
	PurgedAt      *time.Time              `gorm:"column:purged_at"`
	CreatedAt     time.Time               `gorm:"column:created_at"`
	UpdatedAt     time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of PhotoReview.
func (PhotoReview) TableName() string { return "photo_reviews" }
