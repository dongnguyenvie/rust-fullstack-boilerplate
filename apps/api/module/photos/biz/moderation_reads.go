package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// ModerationMedia is a live photo, or the profile video, as moderation screens and verifies it.
type ModerationMedia struct {
	ID         string
	UserID     string
	StorageKey string
	Bucket     string
	// Position is the slot of a photo; 0 for a video.
	Position int
	Video    bool
}

// ModerationReadsStore is what the moderation reads need from storage.
type ModerationReadsStore interface {
	PendingMedia(ctx context.Context, video bool, before time.Time, afterID string, limit int) ([]ModerationMedia, error)
	ApprovedMedia(ctx context.Context, userID string) ([]ModerationMedia, error)
	ApprovedPhotosByID(ctx context.Context, ids []string) ([]ModerationMedia, error)
	ApprovedPhotosOf(ctx context.Context, userID string) ([]ModerationMedia, error)
	IsMainPhoto(ctx context.Context, photoID string) (bool, error)
	SetModerationStatus(ctx context.Context, id string, video bool, status enum.PhotoModerationStatus, reason *string, at time.Time) (string, error)
	RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error
}

// ModerationReads answers the moderation module's reads and writes of photos and profile_videos
// (the photos port ModerationReads), one query per call.
type ModerationReads struct{ store ModerationReadsStore }

// NewModerationReads returns the reads.
func NewModerationReads(store ModerationReadsStore) *ModerationReads {
	return &ModerationReads{store: store}
}

// PendingMedia implements port.ModerationReads.
func (r *ModerationReads) PendingMedia(ctx context.Context, video bool, before time.Time, afterID string, limit int) ([]ModerationMedia, error) {
	return r.store.PendingMedia(ctx, video, before, afterID, limit)
}

// ApprovedMedia implements port.ModerationReads.
func (r *ModerationReads) ApprovedMedia(ctx context.Context, userID string) ([]ModerationMedia, error) {
	return r.store.ApprovedMedia(ctx, userID)
}

// ApprovedPhotos implements port.ModerationReads.
func (r *ModerationReads) ApprovedPhotos(ctx context.Context, ids []string) ([]ModerationMedia, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	return r.store.ApprovedPhotosByID(ctx, ids)
}

// ApprovedPhotosOf implements port.ModerationReads.
func (r *ModerationReads) ApprovedPhotosOf(ctx context.Context, userID string) ([]ModerationMedia, error) {
	return r.store.ApprovedPhotosOf(ctx, userID)
}

// IsMainPhoto implements port.ModerationReads.
func (r *ModerationReads) IsMainPhoto(ctx context.Context, photoID string) (bool, error) {
	return r.store.IsMainPhoto(ctx, photoID)
}

// SetModerationStatus implements port.ModerationReads.
func (r *ModerationReads) SetModerationStatus(ctx context.Context, id string, video bool, status enum.PhotoModerationStatus, reason *string, at time.Time) (string, error) {
	return r.store.SetModerationStatus(ctx, id, video, status, reason, at)
}

// RewriteOriginal implements port.ModerationReads.
func (r *ModerationReads) RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error {
	return r.store.RewriteOriginal(ctx, photoID, key, contentType, size, width, height)
}
