// Package model holds the entities, limits and errors of the files module.
package model

import (
	"time"

	"api/internal/enum"
)

// File is one uploaded object (table files). Statuses: PENDING until the client confirmed the
// upload, UPLOADED once confirmed, ATTACHED when a feature row claimed it, DELETED when it waits
// for the orphan cleanup.
type File struct {
	ID           string `gorm:"primaryKey"`
	OwnerUserID  string
	StorageKey   string
	Bucket       string
	OriginalName string
	ContentType  string
	Size         int
	Folder       *string
	FeatureType  enum.FileFeatureType
	IsPublic     bool
	Status       enum.FileStatus
	ETag         *string `gorm:"column:etag"`
	CreatedAt    time.Time
	UpdatedAt    time.Time
}

// TableName is the table of the entity.
func (File) TableName() string { return "files" }
