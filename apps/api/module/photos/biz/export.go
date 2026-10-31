package biz

import (
	"context"
	"fmt"
	"time"
)

// ExportPhoto is a live photo in photos/photos.json; the storage key and bucket stay out.
type ExportPhoto struct {
	ID               string     `json:"id"`
	Position         int        `json:"position"`
	Width            int        `json:"width"`
	Height           int        `json:"height"`
	ContentType      string     `json:"contentType"`
	SizeBytes        int        `json:"sizeBytes"`
	ModerationStatus string     `json:"moderationStatus"`
	RejectionReason  *string    `json:"rejectionReason"`
	ModeratedAt      *time.Time `json:"moderatedAt"`
	CreatedAt        time.Time  `json:"createdAt"`
	UpdatedAt        time.Time  `json:"updatedAt"`
	Key              string     `json:"-"`
}

// ExportVideo is the metadata of the live profile video (NOL-67), never the file.
type ExportVideo struct {
	DurationMs       int       `json:"durationMs"`
	ContentType      string    `json:"contentType"`
	ModerationStatus string    `json:"moderationStatus"`
	CreatedAt        time.Time `json:"createdAt"`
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
	Video  *ExportVideo
}

// ExportStore reads the member's live photos (position order) and live video.
type ExportStore interface {
	ExportPhotos(ctx context.Context, userID string) ([]ExportPhoto, *ExportVideo, error)
}

// PhotosExport reads the photos and video and fetches each photo original.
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
	photos, video, err := u.store.ExportPhotos(ctx, userID)
	if err != nil {
		return out, err
	}
	out.Photos, out.Video = append(out.Photos, photos...), video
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
