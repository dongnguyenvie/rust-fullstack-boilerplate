package model

import (
	"strings"
	"time"

	"api/internal/enum"
)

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

// CanBePublic reports whether files of feature may be public (a CDN-readable URL): profile photos
// only; every other feature stays private whatever the request says (ENG-81).
func CanBePublic(feature enum.FileFeatureType) bool {
	return feature == enum.FileFeatureTypeProfilePhoto
}
