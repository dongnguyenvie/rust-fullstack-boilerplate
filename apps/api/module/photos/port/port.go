// Package port is what other modules may use of the photos module: the approved photos and video
// of members (profiles, discovery, matches, chats), the likes-you blur (matches, discovery), the
// moderation hand-off (events, normalization, removal of rejected media) and the admin detail
// section. internal/app hands the Adapter to the consumers' interfaces.
package port

import (
	"context"

	"api/module/photos/biz"
	"api/module/photos/model"
)

// Photo is a profile photo.
type Photo = biz.Photo

// ProfileVideo is a profile video.
type ProfileVideo = biz.ProfileVideo

// LikePreview is a server-blurred tile (MAT-27).
type LikePreview = biz.LikePreview

// AdminPhoto is a photo of the admin detail page.
type AdminPhoto = biz.AdminPhoto

// NormalizedImage is an original rewritten for screening.
type NormalizedImage = biz.NormalizedImage

// Domain events of the photos module (ENG-91).
const (
	TopicPhotoUploaded = model.TopicPhotoUploaded
	TopicVideoUploaded = model.TopicVideoUploaded
)

// PhotoUploaded is the payload of TopicPhotoUploaded.
type PhotoUploaded = model.PhotoUploaded

// VideoUploaded is the payload of TopicVideoUploaded.
type VideoUploaded = model.VideoUploaded

// Adapter answers other modules from the photos use cases.
type Adapter struct{ svc *biz.Service }

// New wraps the service.
func New(svc *biz.Service) *Adapter { return &Adapter{svc: svc} }

// VisiblePhotos are the APPROVED photos by user id, in position order (PRO-25, MOD-2).
func (a *Adapter) VisiblePhotos(ctx context.Context, userIDs []string) (map[string][]Photo, error) {
	return a.svc.VisiblePhotos(ctx, userIDs)
}

// VisibleVideos are the APPROVED videos by user id (PRO-153).
func (a *Adapter) VisibleVideos(ctx context.Context, userIDs []string) (map[string]ProfileVideo, error) {
	return a.svc.VisibleVideos(ctx, userIDs)
}

// URL is the read URL of a stored photo or video key (PRO-39).
func (a *Adapter) URL(ctx context.Context, key string) (string, error) { return a.svc.URL(ctx, key) }

// BlurPreview is the blurred main photo of a member (MAT-27).
func (a *Adapter) BlurPreview(ctx context.Context, userID string) LikePreview {
	return a.svc.BlurPreview(ctx, userID)
}

// NormalizeOriginal rewrites an original before screening: HEIC to JPEG, orientation applied,
// metadata stripped.
func (a *Adapter) NormalizeOriginal(ctx context.Context, data []byte) (NormalizedImage, error) {
	return a.svc.NormalizeOriginal(ctx, data)
}

// RemoveRejected takes off a photo still REJECTED (MOD-7).
func (a *Adapter) RemoveRejected(ctx context.Context, photoID string) (bool, error) {
	return a.svc.RemoveRejected(ctx, photoID)
}

// RemoveRejectedVideo takes off a video still REJECTED (MOD-71).
func (a *Adapter) RemoveRejectedVideo(ctx context.Context, videoID string) (bool, error) {
	return a.svc.RemoveRejectedVideo(ctx, videoID)
}

// CountUsable is the member's photos not removed and not rejected (onboarding, PRO-2).
func (a *Adapter) CountUsable(ctx context.Context, userID string) (int, error) {
	return a.svc.Store.CountUsable(ctx, userID)
}

// CountActive is the member's photos not removed.
func (a *Adapter) CountActive(ctx context.Context, userID string) (int, error) {
	return a.svc.Store.CountActive(ctx, userID)
}

// CompactPositions closes the gaps of a member's photo set.
func (a *Adapter) CompactPositions(ctx context.Context, userID string) error {
	return a.svc.CompactPositions(ctx, userID)
}

// DetailSection is the "photos" block of a member's detail page in the admin console (the
// admin port's UserDetailSection).
type DetailSection struct{ svc *biz.Service }

// Section returns the admin detail section.
func (a *Adapter) Section() DetailSection { return DetailSection{svc: a.svc} }

// Name is the key of the section.
func (DetailSection) Name() string { return "photos" }

// Shape is the type of the section.
func (DetailSection) Shape() any { return []biz.AdminPhoto{} }

// Load lists every photo of the member, removed and rejected ones included.
func (s DetailSection) Load(ctx context.Context, userID string, _ bool) (any, error) {
	return s.svc.AdminPhotos(ctx, userID)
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
func (a *Adapter) LivePhotos(ctx context.Context, userID string) ([]SourcePhoto, error) {
	rows, err := a.svc.Store.AllPhotos(ctx, userID)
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
