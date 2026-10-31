package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/photos/model"
)

// Photo is a profile photo as clients see it.
type Photo struct {
	ID               string                     `json:"id" format:"uuid"`
	Position         int                        `json:"position" doc:"0-based slot; 0 is the main photo"`
	Width            int                        `json:"width"`
	Height           int                        `json:"height"`
	ContentType      string                     `json:"contentType"`
	SizeBytes        int                        `json:"sizeBytes"`
	ModerationStatus enum.PhotoModerationStatus `json:"moderationStatus" enum:"PENDING,APPROVED,REJECTED"`
	RejectionReason  *string                    `json:"rejectionReason"`
	CreatedAt        time.Time                  `json:"createdAt"`
	UpdatedAt        time.Time                  `json:"updatedAt"`
	URL              string                     `json:"url" doc:"Signed GET URL (about an hour), or the CDN URL"`
}

// ProfileVideo is the profile video as clients see it (others only ever get an APPROVED one).
type ProfileVideo struct {
	ID               string                     `json:"id" format:"uuid"`
	DurationMs       int                        `json:"durationMs"`
	Width            int                        `json:"width"`
	Height           int                        `json:"height"`
	ContentType      string                     `json:"contentType"`
	SizeBytes        int                        `json:"sizeBytes"`
	ModerationStatus enum.PhotoModerationStatus `json:"moderationStatus" enum:"PENDING,APPROVED,REJECTED"`
	RejectionReason  *string                    `json:"rejectionReason"`
	CreatedAt        time.Time                  `json:"createdAt"`
	URL              string                     `json:"url"`
}

// MediaUpload is step 1 of a photo or video upload (shared by both, ENG-65).
type MediaUpload struct {
	UploadID  string    `json:"uploadId" format:"uuid" doc:"Pass back to the matching confirm operation after the PUT succeeds"`
	UploadURL string    `json:"uploadUrl" doc:"Presigned PUT URL; send the same Content-Type and Content-Length"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// LikePreview is a server-blurred tile: no user id, name, age or original photo URL (MAT-27).
type LikePreview struct {
	ImageURL *string `json:"imageUrl"`
}

func (s *Service) photoDTO(ctx context.Context, p model.Photo) (Photo, error) {
	u, err := s.URL(ctx, p.StorageKey)
	if err != nil {
		return Photo{}, err
	}
	return Photo{
		ID: p.ID, Position: p.Position, Width: p.Width, Height: p.Height, ContentType: p.ContentType,
		SizeBytes: p.SizeBytes, ModerationStatus: p.ModerationStatus, RejectionReason: p.RejectionReason,
		CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt, URL: u,
	}, nil
}

func (s *Service) photoDTOs(ctx context.Context, rows []model.Photo) ([]Photo, error) {
	out := make([]Photo, 0, len(rows))
	for _, r := range rows {
		p, err := s.photoDTO(ctx, r)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, nil
}

func (s *Service) videoDTO(ctx context.Context, v model.ProfileVideo) (ProfileVideo, error) {
	u, err := s.URL(ctx, v.StorageKey)
	if err != nil {
		return ProfileVideo{}, err
	}
	return ProfileVideo{
		ID: v.ID, DurationMs: v.DurationMs, Width: v.Width, Height: v.Height, ContentType: v.ContentType,
		SizeBytes: v.SizeBytes, ModerationStatus: v.ModerationStatus, RejectionReason: v.RejectionReason,
		CreatedAt: v.CreatedAt, URL: u,
	}, nil
}
