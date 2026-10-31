package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/photos/model"
)

// AdminPhotosStore is what the console's photo list needs from storage.
type AdminPhotosStore interface {
	// AllPhotos are every photo of the member, live ones first in position order.
	AllPhotos(ctx context.Context, userID string) ([]model.Photo, error)
}

// AdminPhoto is one photo of a member's detail page in the admin console (ADM-19). Rejected and
// removed photos stay listed: the reviewer needs the whole picture. The admin module serves it
// as a detail section, so it keeps its wire tags.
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
type AdminPhotos struct {
	store AdminPhotosStore
	d     Deps
	urls  urls
}

// NewAdminPhotos returns the use case.
func NewAdminPhotos(store AdminPhotosStore, d Deps) *AdminPhotos {
	return &AdminPhotos{store: store, d: d, urls: newURLs(d)}
}

// Run lists the member's photos for the console.
func (u *AdminPhotos) Run(ctx context.Context, userID string) ([]AdminPhoto, error) {
	rows, err := u.store.AllPhotos(ctx, userID)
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
			if link, err := u.urls.of(ctx, p.StorageKey, model.AdminPhotoURLTTL); err == nil {
				item.URL = &link
			} else {
				u.d.Log.WarnContext(ctx, "photos: signing a photo for the console failed", "photoId", p.ID, "err", err)
			}
		}
		out = append(out, item)
	}
	return out, nil
}
