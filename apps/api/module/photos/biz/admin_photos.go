package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/photos/model"
)

// AdminPhoto is one photo of a member's detail page in the admin console (ADM-19). Rejected and
// removed photos stay listed: the reviewer needs the whole picture.
type AdminPhoto struct {
	ID               string                     `json:"id"`
	Position         int                        `json:"position"`
	ModerationStatus enum.PhotoModerationStatus `json:"moderationStatus" enum:"PENDING,APPROVED,REJECTED"`
	RejectionReason  *string                    `json:"rejectionReason"`
	ModeratedAt      *time.Time                 `json:"moderatedAt"`
	URL              *string                    `json:"url" doc:"Short-lived signed URL; null once removed or when signing failed"`
	DeletedAt        *time.Time                 `json:"deletedAt"`
	CreatedAt        time.Time                  `json:"createdAt"`
}

// AdminPhotos lists every photo of a member, live ones first in position order.
func (s *Service) AdminPhotos(ctx context.Context, userID string) ([]AdminPhoto, error) {
	rows, err := s.Store.AllPhotos(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]AdminPhoto, 0, len(rows))
	for _, p := range rows {
		item := AdminPhoto{
			ID: p.ID, Position: p.Position, ModerationStatus: p.ModerationStatus,
			RejectionReason: p.RejectionReason, ModeratedAt: p.ModeratedAt, DeletedAt: p.DeletedAt,
			CreatedAt: p.CreatedAt,
		}
		if p.DeletedAt == nil {
			if u, err := s.url(ctx, p.StorageKey, model.AdminPhotoURLTTL); err == nil {
				item.URL = &u
			} else {
				s.Log.WarnContext(ctx, "photos: signing a photo for the console failed", "photoId", p.ID, "err", err)
			}
		}
		out = append(out, item)
	}
	return out, nil
}
