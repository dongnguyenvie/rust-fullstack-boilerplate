package biz

import (
	"bytes"
	"context"

	"api/component/faceverify"
	"api/component/imageproc"
	"api/internal/enum"
	modbiz "api/module/moderation/biz"
	"api/module/moderation/model"
)

// SubmitVerificationStore is what submitting a request needs from storage.
type SubmitVerificationStore interface {
	OwnedStore
	MyVerificationStore
	DeciderStore
	PendingVerification(ctx context.Context, userID string) (*model.Verification, error)
}

// Files is the selfie upload of a request (files).
type Files interface {
	// Presign makes a private VERIFICATION_SELFIE slot.
	Presign(ctx context.Context, userID, contentType string, size int) (modbiz.UploadSlot, error)
	Confirm(ctx context.Context, fileID, userID string) (modbiz.UploadedFile, error)
	// Attach claims a confirmed upload; false when it is not the member's or not UPLOADED.
	Attach(ctx context.Context, fileID, userID string) (bool, error)
	// Release hands an attached file back to the orphan cleanup, which deletes the object.
	Release(ctx context.Context, fileID string) error
}

// SubmitVerification confirms the upload, attaches it and makes the request PENDING with a
// snapshot of the approved photos (MOD-62), then runs the automated face check when it is on
// (MOD-68). Idempotent: a request already submitted answers the member's state.
type SubmitVerification struct {
	store   SubmitVerificationStore
	d       Deps
	decider decider
}

// NewSubmitVerification returns the use case.
func NewSubmitVerification(store SubmitVerificationStore, d Deps) *SubmitVerification {
	return &SubmitVerification{store: store, d: d, decider: decider{store: store, d: d}}
}

// Run submits the member's request.
func (u *SubmitVerification) Run(ctx context.Context, userID, requestID string) (VerificationState, error) {
	v, err := owned(ctx, u.store, userID, requestID, "")
	if err != nil {
		return VerificationState{}, err
	}
	if v.Status != model.VerificationStarted {
		return stateOf(ctx, u.store, u.d, userID)
	}
	if v.FileID == nil {
		return VerificationState{}, model.ErrUploadMissing
	}
	file, err := u.d.Files.Confirm(ctx, *v.FileID, userID)
	if err != nil {
		return VerificationState{}, model.ErrUploadMissing
	}
	photos, err := u.d.Photos.ApprovedPhotosOf(ctx, userID)
	if err != nil {
		return VerificationState{}, err
	}
	if len(photos) == 0 {
		return VerificationState{}, model.ErrNoApprovedPhoto
	}
	photoIDs := make([]string, len(photos))
	for i, p := range photos {
		photoIDs[i] = p.ID
	}
	now := u.d.Clock.Now()
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if p, err := u.store.PendingVerification(ctx, userID); err != nil || p != nil {
			if err != nil {
				return err
			}
			return model.ErrAlreadyPending
		}
		if ok, err := u.d.Files.Attach(ctx, *v.FileID, userID); err != nil {
			return err
		} else if !ok {
			return model.ErrUploadMissing
		}
		v.Status, v.PhotoIDs, v.SubmittedAt, v.UpdatedAt = model.VerificationPending, photoIDs, &now, now
		v.StorageKey, v.Bucket = &file.Key, &file.Bucket
		if err := u.store.UpdateVerification(ctx, v); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicVerificationSubmitted, model.VerificationSubmitted{RequestID: v.ID})
	})
	if err != nil {
		return VerificationState{}, err
	}
	if u.d.Config.AutoApprove {
		if err := u.autoVerify(ctx, v.ID); err != nil {
			u.d.Log.WarnContext(ctx, "moderation: automatic verification failed, left for a moderator", "requestId", v.ID, "err", err)
		}
	}
	return stateOf(ctx, u.store, u.d, userID)
}

// autoVerify is the automated face check (MOD-68): exactly one face and a similarity at or above
// the threshold approves; anything else, and any error, leaves the request for a moderator.
func (u *SubmitVerification) autoVerify(ctx context.Context, requestID string) error {
	v, err := u.store.VerificationByID(ctx, requestID)
	if err != nil || v == nil || v.Status != model.VerificationPending || v.StorageKey == nil || v.Bucket == nil {
		return err
	}
	refs, err := u.d.Photos.ApprovedPhotos(ctx, v.PhotoIDs)
	if err != nil || len(refs) == 0 {
		return err
	}
	if len(refs) > model.MaxReferences {
		refs = refs[:model.MaxReferences]
	}
	selfie, err := u.faceImage(ctx, *v.StorageKey, *v.Bucket)
	if err != nil {
		return err
	}
	refImages := make([]faceverify.Image, 0, len(refs))
	for _, r := range refs {
		img, err := u.faceImage(ctx, r.StorageKey, r.Bucket)
		if err != nil {
			return err
		}
		refImages = append(refImages, img)
	}
	res, err := u.d.Faces.Compare(ctx, selfie, refImages)
	if err != nil {
		return err
	}
	name := u.d.Faces.Name()
	v.Provider, v.Similarity, v.FaceCount, v.UpdatedAt = &name, &res.Similarity, &res.Faces, u.d.Clock.Now()
	if err := u.store.UpdateVerification(ctx, v); err != nil {
		return err
	}
	threshold := u.d.Config.AutoApproveAt
	if threshold == 0 {
		threshold = model.DefaultAutoApproveAt
	}
	if res.Faces == 1 && res.Similarity >= threshold {
		return u.decider.decide(ctx, v, true, "", enum.VerificationMethodAutomatic, "")
	}
	return nil
}

// faceImage reads an image and prepares the EXIF-free JPEG of at most 2048 px (MOD-69).
func (u *SubmitVerification) faceImage(ctx context.Context, key, bucket string) (faceverify.Image, error) {
	raw, err := u.d.Objects.Get(ctx, key)
	if err != nil {
		return faceverify.Image{}, err
	}
	img, err := u.d.Images.Process(ctx, bytes.NewReader(raw), imageproc.Options{Format: imageproc.FormatJPEG, Quality: model.ScreeningQuality, MaxWidth: model.ScreeningMaxSide, MaxHeight: model.ScreeningMaxSide})
	if err != nil {
		return faceverify.Image{}, err
	}
	return faceverify.Image{StorageKey: key, Bucket: bucket, Bytes: img.Data}, nil
}
