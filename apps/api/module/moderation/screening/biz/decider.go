package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/model"
)

// DeciderStore is what recording a decision needs from storage.
type DeciderStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	UpdateReview(ctx context.Context, r *model.PhotoReview) error
	AutoRejectionsSince(ctx context.Context, userID string, since time.Time) (int, error)
}

// MediaStatus sets the moderation status of a live photo or video (photos); with the ctx of the
// decision it joins its transaction.
type MediaStatus interface {
	SetModerationStatus(ctx context.Context, id string, video bool, status enum.PhotoModerationStatus, reason *string, at time.Time) (string, error)
}

// ChatPhotos shows (approved) or removes a chat photo after its screening (chats, MOD-11).
type ChatPhotos interface {
	ResolvePhoto(ctx context.Context, messageID string, approved bool) error
}

// Flags raises a user flag (safety).
type Flags interface {
	RaiseFlag(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) error
}

// decision is what a screening records next to the outcome.
type decision struct {
	Labels []screening.Label
	Faces  *int
	Phash  *string
}

// decider records outcomes of the screening job and of moderators.
type decider struct {
	store DeciderStore
	d     Deps
}

// decide records an outcome: the review row, the photo or video status, the claim and the event
// in one transaction; then the rejected copy, the chat photo, the audit entry or the
// automatic-rejection flag follow the commit.
func (u decider) decide(ctx context.Context, r *model.PhotoReview, out outcome, d decision, moderatorID string) (*model.PhotoReview, error) {
	now := u.d.Clock.Now()
	prevStatus := r.Status
	r.Status = out.Status
	if out.Reason != nil {
		r.Reason = out.Reason
	} else if out.Status == enum.PhotoReviewStatusApproved {
		r.Reason = nil
	}
	if d.Labels != nil {
		raw, _ := json.Marshal(d.Labels)
		str := string(raw)
		r.Labels = &str
		top := 0.0
		for _, l := range d.Labels {
			top = max(top, l.Confidence)
		}
		if len(d.Labels) > 0 {
			r.TopConfidence = &top
		}
	}
	if d.Phash != nil {
		r.Phash = d.Phash
	}
	if d.Faces != nil {
		r.FaceCount = d.Faces
	}
	if moderatorID != "" {
		r.ReviewedByID, r.ReviewedAt = &moderatorID, &now
	}
	r.UpdatedAt = now
	mediaBefore := ""
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.UpdateReview(ctx, r); err != nil {
			return err
		}
		if out.Status != enum.PhotoReviewStatusNeedsReview {
			if id, video, ok := mediaID(r); ok {
				status, reason := enum.PhotoModerationStatusApproved, (*string)(nil)
				if out.Status == enum.PhotoReviewStatusRejected {
					status, reason = enum.PhotoModerationStatusRejected, out.Reason
				}
				var err error
				if mediaBefore, err = u.d.MediaStatus.SetModerationStatus(ctx, id, video, status, reason, now); err != nil {
					return err
				}
			}
			if err := u.d.Claims.DropClaims(ctx, enum.QueueItemTypePhoto, []string{r.ID}); err != nil {
				return err
			}
		}
		return u.d.Events.Publish(ctx, model.TopicPhotoDecided, model.PhotoDecided{ReviewID: r.ID, Kind: r.Kind, UserID: r.UserID, PhotoID: r.PhotoID, MessageID: r.MessageID, VideoID: r.VideoID, Status: out.Status, Automatic: moderatorID == ""})
	})
	if err != nil {
		return nil, err
	}
	if out.Status == enum.PhotoReviewStatusRejected {
		u.hold(ctx, r)
	}
	if r.MessageID != nil && out.Status != enum.PhotoReviewStatusNeedsReview {
		if err := u.d.ChatPhotos.ResolvePhoto(ctx, *r.MessageID, out.Status == enum.PhotoReviewStatusApproved); err != nil {
			u.d.Log.ErrorContext(ctx, "moderation: resolving a chat photo failed", "messageId", *r.MessageID, "err", err)
		}
	}
	if moderatorID != "" {
		action := model.AuditPhotoApprove
		if out.Status == enum.PhotoReviewStatusRejected {
			action = model.AuditPhotoReject
		}
		_ = u.d.Audit.Record(ctx, model.AuditEntry{Actor: moderatorID, Action: action, Entity: model.AuditEntityPhoto, EntityID: entityID(r), Target: r.UserID,
			Before: map[string]any{"reviewStatus": prevStatus, "photoStatus": mediaBefore},
			After:  map[string]any{"reviewStatus": out.Status, "reason": out.Reason, "reviewId": r.ID, "kind": r.Kind, "userId": r.UserID}})
	} else if out.Status == enum.PhotoReviewStatusRejected {
		u.checkRejections(ctx, r.UserID)
	}
	return r, nil
}

// mediaID is the live photo or video a review decides; false for a chat photo.
func mediaID(r *model.PhotoReview) (id string, video, ok bool) {
	switch {
	case r.VideoID != nil:
		return *r.VideoID, true, true
	case r.PhotoID != nil:
		return *r.PhotoID, false, true
	}
	return "", false, false
}

// entityID is the audited entity of a review: the photo, the video or the chat message.
func entityID(r *model.PhotoReview) string {
	for _, p := range []*string{r.PhotoID, r.VideoID, r.MessageID} {
		if p != nil {
			return *p
		}
	}
	return ""
}

// hold copies a rejected image to moderation/rejected/<review id>: it survives the owner deleting
// the photo (MOD-7).
func (u decider) hold(ctx context.Context, r *model.PhotoReview) {
	if r.HeldKey != nil {
		return
	}
	key := model.RejectedKeyPrefix + r.ID
	if err := u.d.Objects.Copy(ctx, r.StorageKey, key); err != nil {
		u.d.Log.WarnContext(ctx, "moderation: keeping a rejected image failed", "reviewId", r.ID, "err", err)
		return
	}
	bucket := r.Bucket
	r.HeldKey, r.HeldBucket = &key, &bucket
	if err := u.store.UpdateReview(ctx, r); err != nil {
		u.d.Log.WarnContext(ctx, "moderation: recording a rejected copy failed", "reviewId", r.ID, "err", err)
	}
}

// checkRejections flags a member with 3 automatic rejections in 24 h (MOD-9).
func (u decider) checkRejections(ctx context.Context, userID string) {
	n, err := u.store.AutoRejectionsSince(ctx, userID, u.d.Clock.Now().Add(-model.AutoRejectionsWindow))
	if err != nil {
		u.d.Log.WarnContext(ctx, "moderation: counting rejections failed", "userId", userID, "err", err)
		return
	}
	if n >= model.AutoRejectionsToFlag {
		if err := u.d.Flags.RaiseFlag(ctx, userID, enum.UserFlagTypePhotoRejections, enum.ModerationPriorityNormal, map[string]any{"rejections": n}); err != nil {
			u.d.Log.WarnContext(ctx, "moderation: raising a flag failed", "userId", userID, "err", err)
		}
	}
}
