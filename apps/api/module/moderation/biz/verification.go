package biz

import (
	"bytes"
	"context"
	"math/rand/v2"
	"slices"
	"strings"
	"time"

	"api/common/ids"
	"api/common/paging"
	"api/component/faceverify"
	"api/component/imageproc"
	"api/internal/enum"
	"api/module/moderation/model"
)

// VerificationStart is a new request and the pose to strike (MOD-60).
type VerificationStart struct {
	ID   string                `json:"id"`
	Pose enum.VerificationPose `json:"pose" enum:"PEACE_SIGN,THUMBS_UP,HAND_ON_CHIN,WAVE,TOUCH_NOSE,COVER_ONE_EYE"`
}

// VerificationUpload is the presigned PUT of the selfie.
type VerificationUpload struct {
	UploadID  string    `json:"uploadId"`
	UploadURL string    `json:"uploadUrl"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// MyVerification is the member's state (MOD-63).
type MyVerification struct {
	Status       enum.MemberVerificationStatus `json:"status" enum:"NONE,PENDING,APPROVED,REJECTED"`
	Badge        bool                          `json:"badge" doc:"The badge shows on the card right now (PRO-131)"`
	VerifiedAt   *time.Time                    `json:"verifiedAt"`
	Reason       *string                       `json:"reason" doc:"Reason key of the last rejection while it is the latest outcome"`
	AttemptsLeft int                           `json:"attemptsLeft"`
}

// badgeValid is PRO-131: the badge holds while the current main photo is one of the photos checked.
func badgeValid(verifiedAt *time.Time, photoIDs []string, mainID string) bool {
	return verifiedAt != nil && mainID != "" && slices.Contains(photoIDs, mainID)
}

// StartVerification opens a request with a random pose (MOD-60, MOD-61).
func (s *Service) StartVerification(ctx context.Context, userID string) (VerificationStart, error) {
	states, err := s.Accounts.States(ctx, []string{userID})
	if err != nil {
		return VerificationStart{}, err
	}
	if st := states[userID]; !st.Exists || st.Status != enum.MemberStatusActive {
		return VerificationStart{}, model.ErrNotEligible
	}
	verifiedAt, photoIDs, err := s.Store.ProfileBadge(ctx, userID)
	if err != nil {
		return VerificationStart{}, err
	}
	main, err := s.Store.MainApprovedPhoto(ctx, userID)
	if err != nil {
		return VerificationStart{}, err
	}
	pending, err := s.Store.PendingVerification(ctx, userID)
	if err != nil {
		return VerificationStart{}, err
	}
	rejected, err := s.Store.RejectedVerificationsSince(ctx, userID, s.Clock.Now().Add(-model.VerificationAttemptsWindow))
	if err != nil {
		return VerificationStart{}, err
	}
	switch {
	case badgeValid(verifiedAt, photoIDs, main):
		return VerificationStart{}, model.ErrAlreadyVerified
	case pending != nil:
		return VerificationStart{}, model.ErrAlreadyPending
	case main == "":
		return VerificationStart{}, model.ErrNoApprovedPhoto
	case rejected >= model.MaxVerificationRejections:
		return VerificationStart{}, model.ErrTooManyAttempts
	}
	pose := enum.VerificationPoseValues[rand.IntN(len(enum.VerificationPoseValues))] //nolint:gosec // a pose is not a secret
	now := s.Clock.Now()
	v := model.Verification{ID: ids.New(), UserID: userID, Pose: string(pose), Status: model.VerificationStarted, CreatedAt: now, UpdatedAt: now}
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		if err := s.Store.DeleteStartedVerifications(ctx, userID, nil); err != nil {
			return err
		}
		return s.Store.CreateVerification(ctx, &v)
	})
	return VerificationStart{ID: v.ID, Pose: pose}, err
}

func (s *Service) ownedVerification(ctx context.Context, userID, id, status string) (*model.Verification, error) {
	v, err := s.Store.OwnedVerification(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	if v == nil {
		return nil, model.ErrNotFound
	}
	if status != "" && v.Status != status {
		return nil, model.ErrAlreadyResolved
	}
	return v, nil
}

// CreateVerificationUpload presigns the selfie PUT: private, JPEG / PNG / WebP / HEIC up to 10 MB.
func (s *Service) CreateVerificationUpload(ctx context.Context, userID, requestID, contentType string, size int) (VerificationUpload, error) {
	v, err := s.ownedVerification(ctx, userID, requestID, model.VerificationStarted)
	if err != nil {
		return VerificationUpload{}, err
	}
	slot, err := s.Files.Presign(ctx, userID, contentType, size)
	if err != nil {
		return VerificationUpload{}, err
	}
	v.FileID = &slot.FileID
	v.UpdatedAt = s.Clock.Now()
	if err := s.Store.UpdateVerification(ctx, v); err != nil {
		return VerificationUpload{}, err
	}
	return VerificationUpload{UploadID: slot.FileID, UploadURL: slot.URL, ExpiresAt: slot.ExpiresAt}, nil
}

// SubmitVerification confirms the upload, attaches it and makes the request PENDING with a
// snapshot of the approved photos (MOD-62). Idempotent.
func (s *Service) SubmitVerification(ctx context.Context, userID, requestID string) (MyVerification, error) {
	v, err := s.ownedVerification(ctx, userID, requestID, "")
	if err != nil {
		return MyVerification{}, err
	}
	if v.Status != model.VerificationStarted {
		return s.MyVerification(ctx, userID)
	}
	if v.FileID == nil {
		return MyVerification{}, model.ErrUploadMissing
	}
	file, err := s.Files.Confirm(ctx, *v.FileID, userID)
	if err != nil {
		return MyVerification{}, model.ErrUploadMissing
	}
	photos, err := s.Store.ApprovedPhotosOf(ctx, userID)
	if err != nil {
		return MyVerification{}, err
	}
	if len(photos) == 0 {
		return MyVerification{}, model.ErrNoApprovedPhoto
	}
	photoIDs := make([]string, len(photos))
	for i, p := range photos {
		photoIDs[i] = p.ID
	}
	now := s.Clock.Now()
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		if p, err := s.Store.PendingVerification(ctx, userID); err != nil || p != nil {
			if err != nil {
				return err
			}
			return model.ErrAlreadyPending
		}
		if ok, err := s.Files.Attach(ctx, *v.FileID, userID); err != nil {
			return err
		} else if !ok {
			return model.ErrUploadMissing
		}
		v.Status, v.PhotoIDs, v.SubmittedAt, v.UpdatedAt = model.VerificationPending, photoIDs, &now, now
		v.StorageKey, v.Bucket = &file.Key, &file.Bucket
		if err := s.Store.UpdateVerification(ctx, v); err != nil {
			return err
		}
		return s.Events.Publish(ctx, model.TopicVerificationSubmitted, map[string]string{"requestId": v.ID})
	})
	if err != nil {
		return MyVerification{}, err
	}
	if s.Config.AutoApprove {
		s.autoVerify(ctx, v.ID)
	}
	return s.MyVerification(ctx, userID)
}

// MyVerification is the member's verification state (MOD-63).
func (s *Service) MyVerification(ctx context.Context, userID string) (MyVerification, error) {
	verifiedAt, photoIDs, err := s.Store.ProfileBadge(ctx, userID)
	if err != nil {
		return MyVerification{}, err
	}
	main, err := s.Store.MainApprovedPhoto(ctx, userID)
	if err != nil {
		return MyVerification{}, err
	}
	latest, err := s.Store.LatestVerification(ctx, userID)
	if err != nil {
		return MyVerification{}, err
	}
	rejected, err := s.Store.RejectedVerificationsSince(ctx, userID, s.Clock.Now().Add(-model.VerificationAttemptsWindow))
	if err != nil {
		return MyVerification{}, err
	}
	out := MyVerification{Status: enum.MemberVerificationStatusNone, Badge: badgeValid(verifiedAt, photoIDs, main), VerifiedAt: verifiedAt,
		AttemptsLeft: max(model.MaxVerificationRejections-rejected, 0)}
	if latest != nil {
		out.Status = enum.MemberVerificationStatus(latest.Status)
		if latest.Status == model.VerificationRejected {
			out.Reason = latest.Reason
		}
	}
	return out, nil
}

// autoVerify runs the automated face check (MOD-68): exactly one face and a similarity at or
// above the threshold approves; anything else, and any error, leaves the request for a moderator.
func (s *Service) autoVerify(ctx context.Context, requestID string) {
	if err := s.tryAutoVerify(ctx, requestID); err != nil {
		s.Log.WarnContext(ctx, "moderation: automatic verification failed, left for a moderator", "requestId", requestID, "err", err)
	}
}

func (s *Service) tryAutoVerify(ctx context.Context, requestID string) error {
	v, err := s.Store.VerificationByID(ctx, requestID)
	if err != nil || v == nil || v.Status != model.VerificationPending || v.StorageKey == nil || v.Bucket == nil {
		return err
	}
	refs, err := s.Store.ApprovedPhotos(ctx, v.PhotoIDs)
	if err != nil || len(refs) == 0 {
		return err
	}
	if len(refs) > model.MaxReferences {
		refs = refs[:model.MaxReferences]
	}
	selfie, err := s.faceImage(ctx, *v.StorageKey, *v.Bucket)
	if err != nil {
		return err
	}
	refImages := make([]faceverify.Image, 0, len(refs))
	for _, r := range refs {
		img, err := s.faceImage(ctx, r.Key, r.Bucket)
		if err != nil {
			return err
		}
		refImages = append(refImages, img)
	}
	res, err := s.Faces.Compare(ctx, selfie, refImages)
	if err != nil {
		return err
	}
	name := s.Faces.Name()
	v.Provider, v.Similarity, v.FaceCount, v.UpdatedAt = &name, &res.Similarity, &res.Faces, s.Clock.Now()
	if err := s.Store.UpdateVerification(ctx, v); err != nil {
		return err
	}
	threshold := s.Config.AutoApproveAt
	if threshold == 0 {
		threshold = model.DefaultAutoApproveAt
	}
	if res.Faces == 1 && res.Similarity >= threshold {
		return s.decideVerification(ctx, v, true, "", enum.VerificationMethodAutomatic, "")
	}
	return nil
}

// faceImage reads an image and prepares the EXIF-free JPEG of at most 2048 px (MOD-69).
func (s *Service) faceImage(ctx context.Context, key, bucket string) (faceverify.Image, error) {
	raw, err := s.Objects.Get(ctx, key)
	if err != nil {
		return faceverify.Image{}, err
	}
	img, err := s.Images.Process(ctx, bytes.NewReader(raw), imageproc.Options{Format: imageproc.FormatJPEG, Quality: screeningQuality, MaxWidth: screeningMaxSide, MaxHeight: screeningMaxSide})
	if err != nil {
		return faceverify.Image{}, err
	}
	return faceverify.Image{StorageKey: key, Bucket: bucket, Bytes: img.Data}, nil
}

// decideVerification records a decision: approving sets the badge and its photo snapshot in the
// same transaction (MOD-65); the audit entry and the event follow.
func (s *Service) decideVerification(ctx context.Context, v *model.Verification, approve bool, reason string, method enum.VerificationMethod, moderatorID string) error {
	now := s.Clock.Now()
	m := string(method)
	v.Method = &m
	if approve {
		v.Reason = nil
	} else {
		v.Reason = &reason
	}
	if moderatorID != "" {
		v.ReviewedByID = &moderatorID
	}
	err := s.Store.InTx(ctx, func(ctx context.Context) error {
		won, err := s.Store.DecideVerification(ctx, v, approve, now)
		if err != nil {
			return err
		}
		if !won {
			return model.ErrAlreadyResolved
		}
		if approve {
			if err := s.Store.SetVerified(ctx, v.UserID, now, v.PhotoIDs); err != nil {
				return err
			}
		}
		if err := s.Store.DropClaims(ctx, enum.QueueItemTypeVerification, []string{v.ID}); err != nil {
			return err
		}
		return s.Events.Publish(ctx, model.TopicVerificationDecided, model.VerificationDecided{RequestID: v.ID, UserID: v.UserID, Approved: approve})
	})
	if err != nil {
		return err
	}
	status, action := model.VerificationRejected, actionVerifyReject
	if approve {
		status, action = model.VerificationApproved, actionVerifyApprove
	}
	_ = s.record(ctx, auditEvent{Actor: moderatorID, Action: action, Entity: entityVerification, EntityID: v.ID, Target: v.UserID,
		Before: map[string]any{"status": model.VerificationPending},
		After:  map[string]any{"status": status, "reason": reason, "method": method, "userId": v.UserID, "similarity": v.Similarity}})
	return nil
}

// VerificationPhoto is a reference photo shown next to the selfie.
type VerificationPhoto struct {
	ID  string `json:"id"`
	URL string `json:"url"`
}

// VerificationItem is a request in the admin queue (MOD-64).
type VerificationItem struct {
	ID                 string                   `json:"id"`
	UserID             string                   `json:"userId"`
	UserName           *string                  `json:"userName"`
	Pose               enum.VerificationPose    `json:"pose" enum:"PEACE_SIGN,THUMBS_UP,HAND_ON_CHIN,WAVE,TOUCH_NOSE,COVER_ONE_EYE"`
	SelfieURL          *string                  `json:"selfieUrl"`
	Photos             []VerificationPhoto      `json:"photos"`
	PreviousRejections int                      `json:"previousRejections"`
	Provider           *string                  `json:"provider"`
	Similarity         *float64                 `json:"similarity"`
	Method             *enum.VerificationMethod `json:"method" enum:"MANUAL,AUTOMATIC"`
	Status             string                   `json:"status"`
	Reason             *string                  `json:"reason"`
	SubmittedAt        *time.Time               `json:"submittedAt"`
	DecidedAt          *time.Time               `json:"decidedAt"`
	Claim              *Claim                   `json:"claim"`
}

func (s *Service) verificationItems(ctx context.Context, rows []model.Verification, claims map[string]Claim) ([]VerificationItem, error) {
	userIDs := make([]string, len(rows))
	var photoIDs []string
	for i, v := range rows {
		userIDs[i] = v.UserID
		photoIDs = append(photoIDs, v.PhotoIDs...)
	}
	states, err := s.Accounts.States(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	rejected, err := s.Store.RejectedVerifications(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	photos, err := s.Store.ApprovedPhotos(ctx, photoIDs)
	if err != nil {
		return nil, err
	}
	byID := map[string]MediaRef{}
	for _, p := range photos {
		byID[p.ID] = p
	}
	out := make([]VerificationItem, len(rows))
	for i, v := range rows {
		st := states[v.UserID]
		name := st.FirstName
		if name == nil || strings.TrimSpace(*name) == "" {
			name = st.Name
		}
		item := VerificationItem{ID: v.ID, UserID: v.UserID, UserName: name, Pose: enum.VerificationPose(v.Pose), Photos: []VerificationPhoto{},
			Provider: v.Provider, Similarity: v.Similarity, Status: v.Status, Reason: v.Reason, SubmittedAt: v.SubmittedAt, DecidedAt: v.DecidedAt}
		if v.Method != nil {
			m := enum.VerificationMethod(*v.Method)
			item.Method = &m
		}
		item.PreviousRejections = rejected[v.UserID]
		if v.Status == model.VerificationRejected {
			item.PreviousRejections = max(item.PreviousRejections-1, 0)
		}
		if v.StorageKey != nil && v.SelfieDeletedAt == nil {
			if u, err := s.Signer.PresignGet(ctx, *v.StorageKey, model.ImageURLTTL); err == nil {
				item.SelfieURL = &u
			}
		}
		refs := make([]MediaRef, 0, len(v.PhotoIDs))
		for _, id := range v.PhotoIDs {
			if p, ok := byID[id]; ok {
				refs = append(refs, p)
			}
		}
		slices.SortFunc(refs, func(a, b MediaRef) int { return a.Position - b.Position })
		for _, p := range refs {
			if u, err := s.Signer.PresignGet(ctx, p.Key, model.ImageURLTTL); err == nil {
				item.Photos = append(item.Photos, VerificationPhoto{ID: p.ID, URL: u})
			}
		}
		if c, ok := claims[v.ID]; ok {
			item.Claim = &c
		}
		out[i] = item
	}
	return out, nil
}

// VerificationQueue lists PENDING requests oldest first (MOD-64).
func (s *Service) VerificationQueue(ctx context.Context, in paging.Input) (paging.Page[VerificationItem], error) {
	offset, err := offsetOf(in)
	if err != nil {
		return paging.Page[VerificationItem]{}, err
	}
	rows, err := s.Store.PendingVerifications(ctx, offset, in.Size()+1)
	if err != nil {
		return paging.Page[VerificationItem]{}, err
	}
	page := rows[:min(len(rows), in.Size())]
	rids := make([]string, len(page))
	for i, v := range page {
		rids[i] = v.ID
	}
	claims, err := s.claimsFor(ctx, enum.QueueItemTypeVerification, rids)
	if err != nil {
		return paging.Page[VerificationItem]{}, err
	}
	items, err := s.verificationItems(ctx, page, claims)
	if err != nil {
		return paging.Page[VerificationItem]{}, err
	}
	if len(rows) > in.Size() {
		items = append(items, VerificationItem{})
	}
	return offsetPage(items, in, offset)
}

// ReviewVerification is a moderator's decision (MOD-65).
func (s *Service) ReviewVerification(ctx context.Context, actorID, requestID string, d enum.ModerationDecision, reason string) (VerificationItem, error) {
	v, err := s.Store.VerificationByID(ctx, requestID)
	if err != nil {
		return VerificationItem{}, err
	}
	if v == nil {
		return VerificationItem{}, model.ErrNotFound
	}
	if v.Status != model.VerificationPending {
		return VerificationItem{}, model.ErrAlreadyResolved
	}
	key := strings.TrimSpace(reason)
	if d == enum.ModerationDecisionReject && !slices.Contains(model.VerificationRejectReasons, key) {
		return VerificationItem{}, model.ErrReasonRequired
	}
	if err := s.assertFree(ctx, actorID, enum.QueueItemTypeVerification, []string{v.ID}); err != nil {
		return VerificationItem{}, err
	}
	if err := s.decideVerification(ctx, v, d == enum.ModerationDecisionApprove, key, enum.VerificationMethodManual, actorID); err != nil {
		return VerificationItem{}, err
	}
	updated, err := s.Store.VerificationByID(ctx, v.ID)
	if err != nil || updated == nil {
		return VerificationItem{}, err
	}
	items, err := s.verificationItems(ctx, []model.Verification{*updated}, nil)
	if err != nil {
		return VerificationItem{}, err
	}
	return items[0], nil
}

// PurgeSelfies drops stale STARTED requests and deletes the selfie 30 days after the decision
// (MOD-67); the request row stays for the audit trail.
func (s *Service) PurgeSelfies(ctx context.Context) error {
	now := s.Clock.Now()
	cutoff := now.Add(-model.StartedVerificationTTL)
	if err := s.Store.DeleteStartedVerifications(ctx, "", &cutoff); err != nil {
		return err
	}
	due, err := s.Store.SelfiesDue(ctx, now.Add(-model.SelfieRetention), 200)
	if err != nil {
		return err
	}
	for i := range due {
		s.deleteSelfie(ctx, &due[i])
	}
	return nil
}

func (s *Service) deleteSelfie(ctx context.Context, v *model.Verification) {
	if v.StorageKey != nil && v.SelfieDeletedAt == nil {
		if err := s.Signer.Delete(ctx, *v.StorageKey); err != nil {
			s.Log.WarnContext(ctx, "moderation: deleting a selfie failed", "requestId", v.ID, "err", err)
			return
		}
		if v.FileID != nil {
			if err := s.Files.Release(ctx, *v.FileID); err != nil {
				s.Log.WarnContext(ctx, "moderation: releasing a selfie file failed", "requestId", v.ID, "err", err)
			}
		}
	}
	now := s.Clock.Now()
	v.SelfieDeletedAt = &now
	if err := s.Store.UpdateVerification(ctx, v); err != nil {
		s.Log.WarnContext(ctx, "moderation: recording a selfie deletion failed", "requestId", v.ID, "err", err)
	}
}
