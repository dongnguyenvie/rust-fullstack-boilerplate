package model

import "api/internal/enum"

// Domain events of the photos module (ENG-91), the names of the NestJS photos.events.ts.
const (
	// TopicPhotoUploaded: a photo row was created from a confirmed upload; moderation screens it (MOD-3).
	TopicPhotoUploaded = "photos.photoUploaded"
	// TopicVideoUploaded: a video row was created from a confirmed upload; moderation screens it (MOD-71).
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
