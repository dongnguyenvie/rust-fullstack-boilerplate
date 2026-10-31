package biz

import (
	"context"
	"slices"

	"api/internal/enum"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

// ApprovedMedia are a member's live approved photos and videos (photos).
type ApprovedMedia interface {
	ApprovedMedia(ctx context.Context, userID string) ([]photosport.ModerationMedia, error)
}

// OnReported re-screens the approved photos and video of a member reported for
// INAPPROPRIATE_PHOTOS at urgent priority; they stay visible until a decision (MOD-10).
type OnReported struct {
	screenings screenings
	d          Deps
}

// NewOnReported returns the listener.
func NewOnReported(store ScreeningsStore, d Deps) *OnReported {
	return &OnReported{screenings: screenings{store: store, d: d}, d: d}
}

// Run handles safety.reported.
func (u *OnReported) Run(ctx context.Context, e model.Reported) error {
	if !slices.Contains(e.Reasons, string(enum.ReportReasonInappropriatePhotos)) {
		return nil
	}
	rows, err := u.d.ApprovedMedia.ApprovedMedia(ctx, e.ReportedID)
	if err != nil {
		return err
	}
	for _, m := range rows {
		if err := u.screenings.open(ctx, mediaOf(m), enum.ModerationPriorityUrgent); err != nil {
			return err
		}
	}
	return nil
}

// mediaOf is a photo or video of the photos module as a screening input.
func mediaOf(m photosport.ModerationMedia) media {
	if m.Video {
		return media{Kind: enum.PhotoReviewKindVideo, UserID: m.UserID, Video: m.ID, Key: m.StorageKey, Bucket: m.Bucket}
	}
	return media{Kind: enum.PhotoReviewKindProfile, UserID: m.UserID, Photo: m.ID, Key: m.StorageKey, Bucket: m.Bucket}
}
