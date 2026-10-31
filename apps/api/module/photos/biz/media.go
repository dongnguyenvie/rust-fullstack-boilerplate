package biz

import (
	"context"
	"net/url"
	"strings"
	"time"

	"api/module/photos/model"
)

// Photo is a gallery photo as clients see it; other modules put it on their own responses, so it
// keeps its wire tags.
type Photo struct {
	ID        string    `json:"id" format:"uuid"`
	URL       string    `json:"url" doc:"Short-lived signed GET URL (15 minutes by default), or the CDN URL"`
	Position  int       `json:"position" doc:"0-based slot; 0 is shown first"`
	Width     int       `json:"width"`
	Height    int       `json:"height"`
	CreatedAt time.Time `json:"createdAt"`
}

// MediaUpload is step 1 of a photo upload (PHO-3).
type MediaUpload struct {
	UploadID  string
	URL       string
	Headers   map[string]string
	ExpiresAt time.Time
}

// urls makes the read URL of a stored key: a short-lived signed GET URL, or <CDN>/<key> when a
// CDN fronts the bucket (PHO-10).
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
	return Photo{ID: p.ID, URL: link, Position: p.Position, Width: p.Width, Height: p.Height, CreatedAt: p.CreatedAt}, nil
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
