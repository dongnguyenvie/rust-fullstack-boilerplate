// Package biz holds the photos use cases: profile photos (PRO-20..27), the profile video
// (PRO-150..154), the blurred likes-you copies (MAT-27) and the hand-off to moderation (MOD-3).
package biz

import (
	"context"
	"log/slog"
	"net/url"
	"strings"
	"time"

	"api/common/clock"
	"api/component/events"
	"api/component/imageproc"
	"api/component/uploadprovider"
	"api/internal/enum"
	"api/module/photos/model"
)

// Store is the photos storage. Locked runs fn in one transaction holding the advisory lock of key,
// so two writes on one member's photo set never interleave (no duplicate or gapped position).
type Store interface {
	Locked(ctx context.Context, key string, fn func(tx Store) error) error

	ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error)
	AllPhotos(ctx context.Context, userID string) ([]model.Photo, error)
	CountActive(ctx context.Context, userID string) (int, error)
	CountUsable(ctx context.Context, userID string) (int, error)
	PhotoByFile(ctx context.Context, userID, fileID string) (*model.Photo, error)
	LivePhoto(ctx context.Context, userID, photoID string) (*model.Photo, error)
	RejectedPhoto(ctx context.Context, photoID string) (*model.Photo, error)
	VisiblePhotos(ctx context.Context, userIDs []string) ([]model.Photo, error)
	CreatePhoto(ctx context.Context, p *model.Photo) error
	ShiftPositions(ctx context.Context, userID string, from int, at time.Time) error
	SetPosition(ctx context.Context, photoID string, position int, at time.Time) error
	SoftDeletePhoto(ctx context.Context, photoID string, at time.Time) (bool, error)

	VideoByFile(ctx context.Context, userID, fileID string) (*model.ProfileVideo, error)
	LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error)
	RejectedVideo(ctx context.Context, videoID string) (*model.ProfileVideo, error)
	VisibleVideos(ctx context.Context, userIDs []string) ([]model.ProfileVideo, error)
	CreateVideo(ctx context.Context, v *model.ProfileVideo) error
	SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error)
}

// UploadRequest asks the files module for a private upload slot.
type UploadRequest struct {
	Filename    string
	ContentType string
	Size        int
	FeatureType enum.FileFeatureType
}

// UploadSlot is a PENDING file and where the client PUTs it.
type UploadSlot struct {
	FileID    string
	URL       string
	ExpiresAt time.Time
}

// UploadedFile is a confirmed upload: the object exists with the declared size and type.
type UploadedFile struct {
	ID          string
	Key         string
	Bucket      string
	ContentType string
	Size        int
	FeatureType enum.FileFeatureType
}

// Files is what photos asks of the files module (presign, confirm, attach, release).
type Files interface {
	Presign(ctx context.Context, userID string, in UploadRequest) (UploadSlot, error)
	Confirm(ctx context.Context, fileID, userID string) (UploadedFile, error)
	// Attach claims a confirmed upload; false when it is not the member's or not UPLOADED.
	Attach(ctx context.Context, fileID, userID string) (bool, error)
	// Release hands an attached file back to the orphan cleanup, which deletes the object.
	Release(ctx context.Context, fileID string) error
}

// Members is what photos asks of the users module.
type Members interface {
	// OnboardingCompleted reports a member past onboarding: the photo minimum applies (PRO-23).
	OnboardingCompleted(ctx context.Context, userID string) (bool, error)
}

// Objects reads and writes whole objects of the bucket (blurred copies, normalized originals).
type Objects interface {
	Get(ctx context.Context, key string) ([]byte, error)
	Put(ctx context.Context, key string, data []byte, contentType string) error
}

// Signer is the part of the upload provider photos uses directly.
type Signer interface {
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Head(ctx context.Context, key string) (uploadprovider.ObjectInfo, error)
	Delete(ctx context.Context, key string) error
}

// Deps are the collaborators of Service.
type Deps struct {
	Store   Store
	Files   Files
	Members Members
	Objects Objects
	Signer  Signer
	Images  imageproc.Processor
	Events  events.Publisher
	Clock   clock.Clock
	Log     *slog.Logger
	// CDNURL, when set, makes photo and video URLs <CDNURL>/<key> instead of signed (PHOTO_CDN_URL).
	CDNURL string
}

// Service holds every photos use case.
type Service struct{ Deps }

// New returns the service.
func New(d Deps) *Service { return &Service{Deps: d} }

func photoLock(userID string) string { return "photos:" + userID }
func videoLock(userID string) string { return "videos:" + userID }

// URL is a short-lived signed GET URL of key, or <CDN>/<key> when a CDN fronts the bucket (PRO-39).
func (s *Service) URL(ctx context.Context, key string) (string, error) {
	return s.url(ctx, key, model.PhotoURLTTL)
}

func (s *Service) url(ctx context.Context, key string, ttl time.Duration) (string, error) {
	if s.CDNURL != "" {
		parts := strings.Split(key, "/")
		for i, p := range parts {
			parts[i] = url.PathEscape(p)
		}
		return strings.TrimRight(s.CDNURL, "/") + "/" + strings.Join(parts, "/"), nil
	}
	return s.Signer.PresignGet(ctx, key, ttl)
}
