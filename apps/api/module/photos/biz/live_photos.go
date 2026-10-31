package biz

import "context"

// LivePhotosStore is what the live photo list needs from storage.
type LivePhotosStore interface {
	AdminPhotosStore
}

// SourcePhoto is a live photo with its object, any moderation status (safety's report evidence,
// SAF-34).
type SourcePhoto struct {
	ID               string
	Position         int
	ModerationStatus string
	Key              string
	Bucket           string
}

// LivePhotos lists the member's photos that are not deleted, in position order.
type LivePhotos struct{ store LivePhotosStore }

// NewLivePhotos returns the use case.
func NewLivePhotos(store LivePhotosStore) *LivePhotos { return &LivePhotos{store: store} }

// Run reads the member's live photos.
func (u *LivePhotos) Run(ctx context.Context, userID string) ([]SourcePhoto, error) {
	rows, err := u.store.AllPhotos(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := []SourcePhoto{}
	for _, p := range rows {
		if p.DeletedAt != nil {
			continue
		}
		out = append(out, SourcePhoto{ID: p.ID, Position: p.Position, ModerationStatus: string(p.ModerationStatus), Key: p.StorageKey, Bucket: p.Bucket})
	}
	return out, nil
}
