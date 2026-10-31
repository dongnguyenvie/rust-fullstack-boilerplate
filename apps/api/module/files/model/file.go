// Package model holds the entities, limits and errors of the files module.
package model

import (
	"net/http"
	"strings"
	"time"

	"api/common/apperror"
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

// Limits mirrored from packages/core (PHOTO_LIMITS, PROFILE_VIDEO_LIMITS, SUPPORT_SCREENSHOT_MAX_BYTES).
const (
	PhotoMaxBytes             = 10 * 1024 * 1024
	ProfileVideoMaxBytes      = 30 * 1024 * 1024
	SupportScreenshotMaxBytes = 5 * 1024 * 1024
	// UploadMaxBytes is the cap of any upload request.
	UploadMaxBytes = 20 * 1024 * 1024
	// OrphanAge is how long an unclaimed file lives before the cleanup deletes it.
	OrphanAge = 24 * time.Hour
)

// PhotoTypes are the accepted image types (PHOTO_LIMITS.contentTypes).
var PhotoTypes = []string{"image/jpeg", "image/png", "image/webp", "image/heic"}

// VideoTypes are the accepted profile video types (PROFILE_VIDEO_LIMITS.contentTypes).
var VideoTypes = []string{"video/mp4", "video/quicktime", "video/webm"}

// AttachmentTypes are the types any upload request may name.
var AttachmentTypes = append(append([]string{}, PhotoTypes...),
	"application/pdf",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
)

// IsAcceptedType reports whether contentType may be uploaded for feature at all.
func IsAcceptedType(feature enum.FileFeatureType, contentType string) bool {
	switch feature {
	case enum.FileFeatureTypeProfileVideo:
		return contains(VideoTypes, contentType)
	case enum.FileFeatureTypeChatVoice:
		return strings.HasPrefix(contentType, "audio/")
	default:
		return contains(AttachmentTypes, contentType)
	}
}

func contains(list []string, v string) bool {
	for _, s := range list {
		if s == v {
			return true
		}
	}
	return false
}

// DeletableStatuses are the statuses the orphan cleanup removes after OrphanAge.
var DeletableStatuses = []enum.FileStatus{enum.FileStatusPending, enum.FileStatusUploaded, enum.FileStatusDeleted}

// Errors of the module.
var (
	ErrFileInvalid     = apperror.New(http.StatusBadRequest, apperror.CodeFileInvalid, "")
	ErrFileMismatch    = apperror.New(http.StatusBadRequest, apperror.CodeFileMismatch, "")
	ErrFileUnavailable = apperror.New(http.StatusConflict, apperror.CodeFileUnavailable, "")
	ErrFileAttached    = apperror.New(http.StatusConflict, apperror.CodeFileAttached, "")
	ErrFileNotFound    = apperror.NotFound("file not found")
)

// CanBePublic reports whether files of feature may be public (a CDN-readable URL): profile photos
// only; every other feature stays private whatever the request says (ENG-81).
func CanBePublic(feature enum.FileFeatureType) bool {
	return feature == enum.FileFeatureTypeProfilePhoto
}
