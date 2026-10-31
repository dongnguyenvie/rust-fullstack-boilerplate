package biz

import (
	"bytes"
	"context"

	"api/component/imageproc"
	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

// ScreenStore is what the screening job needs from storage.
type ScreenStore interface {
	DeciderStore
	ReviewByID(ctx context.Context, id string) (*model.PhotoReview, error)
	RejectedHashes(ctx context.Context, userID, exceptID string, limit int) ([]string, error)
}

// Originals rewrites an original without its metadata (photos, MOD-91).
type Originals interface {
	NormalizeOriginal(ctx context.Context, data []byte) (photosport.NormalizedImage, error)
}

// PhotoRows are the photo rows the screening job reads and corrects (photos).
type PhotoRows interface {
	// IsMainPhoto reports a live photo at position 0: its screening also counts faces (MOD-5).
	IsMainPhoto(ctx context.Context, photoID string) (bool, error)
	RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error
}

// Screen is the screening job (MOD-3): 3 attempts, then it fails closed to NEEDS_REVIEW (MOD-6).
type Screen struct {
	store   ScreenStore
	d       Deps
	decider decider
}

// NewScreen returns the use case.
func NewScreen(store ScreenStore, d Deps) *Screen {
	return &Screen{store: store, d: d, decider: decider{store: store, d: d}}
}

// Run screens the review of j once; lastAttempt turns a provider failure into NEEDS_REVIEW.
func (u *Screen) Run(ctx context.Context, j model.ScreenJob, lastAttempt bool) error {
	r, err := u.store.ReviewByID(ctx, j.ReviewID)
	if err != nil || r == nil || r.Status != enum.PhotoReviewStatusScreening {
		return err
	}
	if r.Kind == enum.PhotoReviewKindVideo {
		return u.screenVideo(ctx, r, lastAttempt)
	}
	bytesJPEG, phash, err := u.prepare(ctx, r, lastAttempt)
	if err != nil {
		return err
	}
	if phash != "" {
		matched, err := u.matchesRejected(ctx, r, phash)
		if err != nil {
			return err
		}
		if matched {
			_, err := u.decider.decide(ctx, r, outcome{enum.PhotoReviewStatusRejected, reasonOf(model.ReasonReupload)}, decision{Phash: &phash}, "")
			return err
		}
	}
	detectFaces := false
	if r.Kind == enum.PhotoReviewKindProfile && r.PhotoID != nil {
		if detectFaces, err = u.d.PhotoRows.IsMainPhoto(ctx, *r.PhotoID); err != nil {
			return err
		}
	}
	var labels []screening.Label
	var faces *int
	var out outcome
	res, err := u.d.Photo.Screen(ctx, screening.Image{StorageKey: r.StorageKey, Bucket: r.Bucket, Bytes: bytesJPEG, DetectFaces: detectFaces})
	if err != nil {
		if !lastAttempt {
			return err
		}
		u.d.Log.WarnContext(ctx, "moderation: screening failed after retries", "reviewId", r.ID, "err", err)
		out = outcome{enum.PhotoReviewStatusNeedsReview, reasonOf(model.ReasonScreeningFailed)}
	} else {
		labels, faces = res.Labels, res.Faces
		out = classify(u.d.Config, labels)
		if out.Status == enum.PhotoReviewStatusApproved && detectFaces && faces != nil && *faces == 0 {
			out = outcome{enum.PhotoReviewStatusNeedsReview, reasonOf(model.ReasonNoFace)}
		}
	}
	d := decision{Labels: labels, Faces: faces}
	if phash != "" {
		d.Phash = &phash
	}
	_, err = u.decider.decide(ctx, r, out, d, "")
	return err
}

func (u *Screen) screenVideo(ctx context.Context, r *model.PhotoReview, lastAttempt bool) error {
	var out outcome
	labels, err := u.d.Video.Screen(ctx, r.StorageKey, r.Bucket)
	if err != nil {
		if !lastAttempt {
			return err
		}
		u.d.Log.WarnContext(ctx, "moderation: video screening failed after retries", "reviewId", r.ID, "err", err)
		out = outcome{enum.PhotoReviewStatusNeedsReview, reasonOf(model.ReasonScreeningFailed)}
	} else {
		out = classify(u.d.Config, labels)
	}
	_, err = u.decider.decide(ctx, r, out, decision{Labels: labels}, "")
	return err
}

// prepare reads the original, rewrites it without metadata when this is its first screening
// (MOD-91) and returns the screening JPEG and its dHash. Unreadable or undecodable images are
// screened as uploaded (stub) or fail closed on the last attempt.
func (u *Screen) prepare(ctx context.Context, r *model.PhotoReview, lastAttempt bool) ([]byte, string, error) {
	raw, err := u.d.Objects.Get(ctx, r.StorageKey)
	if err != nil {
		if !lastAttempt {
			return nil, "", err
		}
		u.d.Log.WarnContext(ctx, "moderation: reading the original failed", "key", r.StorageKey, "err", err)
		return nil, "", nil
	}
	clean := raw
	if norm, err := u.d.Originals.NormalizeOriginal(ctx, raw); err != nil {
		u.d.Log.WarnContext(ctx, "moderation: normalizing the original failed", "key", r.StorageKey, "err", err)
	} else {
		clean = norm.Data
		if r.Priority == enum.ModerationPriorityNormal {
			if err := u.d.Objects.Put(ctx, r.StorageKey, norm.Data, norm.ContentType); err != nil {
				u.d.Log.WarnContext(ctx, "moderation: rewriting the original failed", "key", r.StorageKey, "err", err)
			} else if r.PhotoID != nil {
				if err := u.d.PhotoRows.RewriteOriginal(ctx, *r.PhotoID, r.StorageKey, norm.ContentType, len(norm.Data), norm.Width, norm.Height); err != nil {
					u.d.Log.WarnContext(ctx, "moderation: updating the photo row failed", "photoId", *r.PhotoID, "err", err)
				}
			}
		}
	}
	img, err := u.d.Images.Process(ctx, bytes.NewReader(clean), imageproc.Options{Format: imageproc.FormatJPEG, Quality: model.ScreeningQuality, MaxWidth: model.ScreeningMaxSide, MaxHeight: model.ScreeningMaxSide})
	if err != nil {
		u.d.Log.WarnContext(ctx, "moderation: preparing the screening image failed", "key", r.StorageKey, "err", err)
		return nil, "", nil
	}
	phash, err := dHash(img.Data)
	if err != nil {
		phash = ""
	}
	return img.Data, phash, nil
}

// matchesRejected reports a re-upload of one of the member's rejected images (MOD-9).
func (u *Screen) matchesRejected(ctx context.Context, r *model.PhotoReview, phash string) (bool, error) {
	hashes, err := u.store.RejectedHashes(ctx, r.UserID, r.ID, model.RejectedHashesChecked)
	if err != nil {
		return false, err
	}
	for _, h := range hashes {
		if hamming(h, phash) <= model.ReuploadMaxDistance {
			return true, nil
		}
	}
	return false, nil
}
