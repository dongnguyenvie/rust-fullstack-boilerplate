// Package model holds the photos module's entities, errors and constants.
package model

import "time"

// Photo is a row of `photos` (PHO-1..8). Position is 0-based and gapless among the live photos of
// a member; DeletedAt marks a soft delete (PHO-7).
type Photo struct {
	ID          string     `gorm:"column:id;primaryKey"`
	UserID      string     `gorm:"column:user_id"`
	FileID      string     `gorm:"column:file_id"`
	StorageKey  string     `gorm:"column:storage_key"`
	Bucket      string     `gorm:"column:bucket"`
	Position    int        `gorm:"column:position"`
	Width       int        `gorm:"column:width"`
	Height      int        `gorm:"column:height"`
	ContentType string     `gorm:"column:content_type"`
	SizeBytes   int        `gorm:"column:size_bytes"`
	CreatedAt   time.Time  `gorm:"column:created_at"`
	UpdatedAt   time.Time  `gorm:"column:updated_at"`
	DeletedAt   *time.Time `gorm:"column:deleted_at"`
}

// TableName is the table of Photo.
func (Photo) TableName() string { return "photos" }
