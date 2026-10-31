package port

import "api/internal/enum"

// Transitional types and topics: the moderation module (screening, selfie verification) still
// imports them until BP-1.6 removes its photo screening. Nothing in photos publishes or fills them
// any more. TODO(BP-1.13): delete this file once moderation no longer imports it.

// Domain events the photos module no longer publishes.
const (
	TopicPhotoUploaded = "photos.photoUploaded"
	TopicVideoUploaded = "photos.videoUploaded"
)

// PhotoUploaded is the payload of TopicPhotoUploaded.
type PhotoUploaded struct {
	PhotoID          string                     `json:"photoId"`
	UserID           string                     `json:"userId"`
	FileID           string                     `json:"fileId"`
	StorageKey       string                     `json:"storageKey"`
	Bucket           string                     `json:"bucket"`
	ModerationStatus enum.PhotoModerationStatus `json:"moderationStatus"`
}

// VideoUploaded is the payload of TopicVideoUploaded.
type VideoUploaded struct {
	VideoID    string `json:"videoId"`
	UserID     string `json:"userId"`
	StorageKey string `json:"storageKey"`
	Bucket     string `json:"bucket"`
}

// ModerationMedia is a photo or video as moderation screens it.
type ModerationMedia struct {
	ID         string
	UserID     string
	StorageKey string
	Bucket     string
	Position   int
	Video      bool
}

// NormalizedImage is an original rewritten for screening.
type NormalizedImage struct {
	Data        []byte
	ContentType string
	Width       int
	Height      int
}
