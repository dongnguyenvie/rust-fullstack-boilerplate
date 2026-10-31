package biz

import (
	"context"
	"fmt"
	"time"
)

// ExportPhoto is a live photo in photos/photos.json; the storage key and bucket stay out.
type ExportPhoto struct {
	ID          string    `json:"id"`
	Position    int       `json:"position"`
	Width       int       `json:"width"`
	Height      int       `json:"height"`
	ContentType string    `json:"contentType"`
	SizeBytes   int       `json:"sizeBytes"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
	Key         string    `json:"-"`
}

// ExportBody is one photo original in photos/.
type ExportBody struct {
	Name string
	Body []byte
}

// Export is the photos part of the member's data export (ACC-141).
type Export struct {
	Photos []ExportPhoto
	Bodies []ExportBody
	// Video is always nil: the profile video is gone (BP-1.9); users' export drops the field with
	// BP-1.8.
	Video any
}

// ExportStore reads the member's live photos (position order).
type ExportStore interface {
	ExportPhotos(ctx context.Context, userID string) ([]ExportPhoto, error)
}

// PhotosExport reads the photos and fetches each photo original.
type PhotosExport struct {
	store ExportStore
	d     Deps
}

// NewPhotosExport returns the use case.
func NewPhotosExport(store ExportStore, d Deps) *PhotosExport {
	return &PhotosExport{store: store, d: d}
}

// Run is the member's photos export.
func (u *PhotosExport) Run(ctx context.Context, userID string) (Export, error) {
	out := Export{Photos: []ExportPhoto{}}
	photos, err := u.store.ExportPhotos(ctx, userID)
	if err != nil {
		return out, err
	}
	out.Photos = append(out.Photos, photos...)
	for _, p := range photos {
		body, err := u.d.Objects.Get(ctx, p.Key)
		if err != nil {
			return out, err
		}
		out.Bodies = append(out.Bodies, ExportBody{Name: fmt.Sprintf("photos/photo-%02d.%s", p.Position+1, exportExt(p.ContentType)), Body: body})
	}
	return out, nil
}

func exportExt(contentType string) string {
	switch contentType {
	case "image/png":
		return "png"
	case "image/webp":
		return "webp"
	}
	return "jpg"
}
