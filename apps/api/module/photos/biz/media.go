package biz

import (
	"context"
	"net/url"
	"strings"
	"time"

	"api/internal/enum"
	"api/module/photos/model"
)

// Photo is a profile photo as clients see it; other modules put it on their own responses (the
// public profile), so it keeps its wire tags.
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

// ProfileVideo is the profile video as clients see it (others only ever get an APPROVED one);
// like Photo it is on other modules' responses.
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

// LikePreview is a server-blurred tile: no user id, name, age or original photo URL (MAT-27);
// matches and discovery put it on their responses.
type LikePreview struct {
	ImageURL *string `json:"imageUrl"`
}

// MediaUpload is step 1 of a photo or video upload (shared by both, ENG-65).
type MediaUpload struct {
	UploadID  string
	UploadURL string
	ExpiresAt time.Time
}

// urls makes the read URL of a stored key: a short-lived signed GET URL, or <CDN>/<key> when a
// CDN fronts the bucket (PRO-39).
type urls struct {
	signer Signer
	cdn    string
}

func newURLs(d Deps) urls { return urls{signer: d.Signer, cdn: d.CDNURL} }

func (u urls) of(ctx context.Context, key string, ttl time.Duration) (string, error) {
	if u.cdn != "" {
		parts := strings.Split(key, "/")
		for i, p := range parts {
			parts[i] = url.PathEscape(p)
		}
		return strings.TrimRight(u.cdn, "/") + "/" + strings.Join(parts, "/"), nil
	}
	return u.signer.PresignGet(ctx, key, ttl)
}

func (u urls) photo(ctx context.Context, p model.Photo) (Photo, error) {
	link, err := u.of(ctx, p.StorageKey, model.PhotoURLTTL)
	if err != nil {
		return Photo{}, err
	}
	return Photo{
		ID: p.ID, Position: p.Position, Width: p.Width, Height: p.Height, ContentType: p.ContentType,
		SizeBytes: p.SizeBytes, ModerationStatus: p.ModerationStatus, RejectionReason: p.RejectionReason,
		CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt, URL: link,
	}, nil
}

func (u urls) photos(ctx context.Context, rows []model.Photo) ([]Photo, error) {
	out := make([]Photo, 0, len(rows))
	for _, r := range rows {
		p, err := u.photo(ctx, r)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, nil
}

func (u urls) video(ctx context.Context, v model.ProfileVideo) (ProfileVideo, error) {
	link, err := u.of(ctx, v.StorageKey, model.PhotoURLTTL)
	if err != nil {
		return ProfileVideo{}, err
	}
	return ProfileVideo{
		ID: v.ID, DurationMs: v.DurationMs, Width: v.Width, Height: v.Height, ContentType: v.ContentType,
		SizeBytes: v.SizeBytes, ModerationStatus: v.ModerationStatus, RejectionReason: v.RejectionReason,
		CreatedAt: v.CreatedAt, URL: link,
	}, nil
}

// MediaURL is the read URL of a stored photo or video key (PRO-39).
type MediaURL struct{ urls urls }

// NewMediaURL returns the use case.
func NewMediaURL(d Deps) *MediaURL { return &MediaURL{urls: newURLs(d)} }

// Run is the URL of key.
func (u *MediaURL) Run(ctx context.Context, key string) (string, error) {
	return u.urls.of(ctx, key, model.PhotoURLTTL)
}
