package port

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/photos/biz"
)

// ModerationMedia is a live photo, or the profile video, as moderation screens and verifies it.
type ModerationMedia = biz.ModerationMedia

// ModerationReads answers the moderation module's reads and writes of photos and profile_videos:
// the screening pipeline (MOD-1..11) and selfie verification (MOD-60..69). Every call made with
// the ctx of a moderation transaction joins it (common/dbtx).
type ModerationReads interface {
	// PendingMedia are live PENDING photos (the profile videos when video) created before before,
	// with an id after afterID, in id order, at most limit.
	PendingMedia(ctx context.Context, video bool, before time.Time, afterID string, limit int) ([]ModerationMedia, error)
	// ApprovedMedia are the member's live APPROVED photos and videos.
	ApprovedMedia(ctx context.Context, userID string) ([]ModerationMedia, error)
	// ApprovedPhotos are the live APPROVED photos among ids, in position order.
	ApprovedPhotos(ctx context.Context, ids []string) ([]ModerationMedia, error)
	// ApprovedPhotosOf are the member's live APPROVED photos in position order: the first is the
	// main approved photo.
	ApprovedPhotosOf(ctx context.Context, userID string) ([]ModerationMedia, error)
	// IsMainPhoto reports a live photo at position 0.
	IsMainPhoto(ctx context.Context, photoID string) (bool, error)
	// SetModerationStatus sets the moderation status of a live photo (the video when video) and
	// returns the status it had, "" when there is no such row.
	SetModerationStatus(ctx context.Context, id string, video bool, status enum.PhotoModerationStatus, reason *string, at time.Time) (string, error)
	// RewriteOriginal records the type, size and dimensions of a photo whose original was
	// rewritten without metadata (MOD-91), while its key is still key.
	RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error
}
