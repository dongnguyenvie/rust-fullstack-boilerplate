package biz

import (
	"context"
	"encoding/json"

	"api/common/ids"
	"api/component/queue"
	"api/internal/enum"
	"api/module/moderation/model"
)

// ScreeningsStore is what opening a screening needs from storage.
type ScreeningsStore interface {
	CreateReview(ctx context.Context, r *model.PhotoReview) error
}

// media is a photo, chat photo or video to hand to a screening.
type media struct {
	Kind   enum.PhotoReviewKind
	UserID string
	Photo  string
	Video  string
	// Message is the chat message of a chat photo.
	Message string
	Key     string
	Bucket  string
}

// screenings opens screenings and queues their job: every screening starts here (MOD-1, MOD-3).
type screenings struct {
	store ScreeningsStore
	d     Deps
}

// open writes the SCREENING row of m and queues its job.
func (s screenings) open(ctx context.Context, m media, p enum.ModerationPriority) error {
	now := s.d.Clock.Now()
	r := model.PhotoReview{ID: ids.New(), Kind: m.Kind, UserID: m.UserID, StorageKey: m.Key, Bucket: m.Bucket, Status: enum.PhotoReviewStatusScreening,
		Priority: p, Provider: s.d.Photo.Name(), CreatedAt: now, UpdatedAt: now}
	if m.Kind == enum.PhotoReviewKindVideo {
		r.Provider = s.d.Video.Name()
	}
	if m.Photo != "" {
		r.PhotoID = &m.Photo
	}
	if m.Video != "" {
		r.VideoID = &m.Video
	}
	if m.Message != "" {
		r.MessageID = &m.Message
	}
	if err := s.store.CreateReview(ctx, &r); err != nil {
		return err
	}
	return s.requeue(ctx, r.ID)
}

// requeue queues the job of a screening under its id, so a job already queued is kept.
func (s screenings) requeue(ctx context.Context, reviewID string) error {
	raw, _ := json.Marshal(model.ScreenJob{ReviewID: reviewID})
	_, err := s.d.Jobs.Enqueue(ctx, model.JobScreen, raw, queue.WithID("screen:"+reviewID))
	return err
}
