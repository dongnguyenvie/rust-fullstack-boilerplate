// Package model holds the photos module's entities, errors, events, jobs and constants.
package model

import (
	"time"

	"api/internal/enum"
)

// Photo is a row of `photos` (PRO-20..27). Position is 0-based and gapless among the live photos
// of a member; DeletedAt marks a soft delete.
type Photo struct {
	ID               string                     `gorm:"column:id;primaryKey"`
	UserID           string                     `gorm:"column:user_id"`
	FileID           string                     `gorm:"column:file_id"`
	StorageKey       string                     `gorm:"column:storage_key"`
	Bucket           string                     `gorm:"column:bucket"`
	Position         int                        `gorm:"column:position"`
	Width            int                        `gorm:"column:width"`
	Height           int                        `gorm:"column:height"`
	ContentType      string                     `gorm:"column:content_type"`
	SizeBytes        int                        `gorm:"column:size_bytes"`
	ModerationStatus enum.PhotoModerationStatus `gorm:"column:moderation_status"`
	RejectionReason  *string                    `gorm:"column:rejection_reason"`
	ModeratedAt      *time.Time                 `gorm:"column:moderated_at"`
	CreatedAt        time.Time                  `gorm:"column:created_at"`
	UpdatedAt        time.Time                  `gorm:"column:updated_at"`
	DeletedAt        *time.Time                 `gorm:"column:deleted_at"`
}

// TableName is the table of Photo.
func (Photo) TableName() string { return "photos" }

// ProfileVideo is a row of `profile_videos` (PRO-150..154): at most one live row per member.
type ProfileVideo struct {
	ID               string                     `gorm:"column:id;primaryKey"`
	UserID           string                     `gorm:"column:user_id"`
	FileID           string                     `gorm:"column:file_id"`
	StorageKey       string                     `gorm:"column:storage_key"`
	Bucket           string                     `gorm:"column:bucket"`
	ContentType      string                     `gorm:"column:content_type"`
	SizeBytes        int                        `gorm:"column:size_bytes"`
	DurationMs       int                        `gorm:"column:duration_ms"`
	Width            int                        `gorm:"column:width"`
	Height           int                        `gorm:"column:height"`
	ModerationStatus enum.PhotoModerationStatus `gorm:"column:moderation_status"`
	RejectionReason  *string                    `gorm:"column:rejection_reason"`
	ModeratedAt      *time.Time                 `gorm:"column:moderated_at"`
	CreatedAt        time.Time                  `gorm:"column:created_at"`
	UpdatedAt        time.Time                  `gorm:"column:updated_at"`
	DeletedAt        *time.Time                 `gorm:"column:deleted_at"`
}

// TableName is the table of ProfileVideo.
func (ProfileVideo) TableName() string { return "profile_videos" }
