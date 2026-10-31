package biz

import (
	"bytes"
	"context"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"api/common/ids"
	"api/common/paging"
	"api/component/imageproc"
	"api/component/pubsub"
	"api/component/queue"
	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

const (
	screeningMaxSide = 2048
	screeningQuality = 85
	// ScreenAttempts is the number of attempts of a screening job (MOD-3).
	ScreenAttempts = 3
)

var defaultRejectLabels = []string{"Explicit Nudity", "Explicit", "Sexual Activity", "Violence"}

type screenJob struct {
	ReviewID string `json:"reviewId"`
}

// outcome is a decision on a review.
type outcome struct {
	Status enum.PhotoReviewStatus
	Reason *string
}

func reasonOf(s string) *string { return &s }

// Classify applies the thresholds of MOD-4 to the top-level labels.
func (s *Service) Classify(labels []screening.Label) outcome {
	rejectAt, reviewAt, rejectLabels := s.Config.RejectAt, s.Config.ReviewAt, s.Config.RejectLabels
	if rejectAt == 0 {
		rejectAt = 90
	}
	if reviewAt == 0 {
		reviewAt = 50
	}
	if len(rejectLabels) == 0 {
		rejectLabels = defaultRejectLabels
	}
	var considered []screening.Label
	for _, l := range labels {
		if l.Parent == "" {
			considered = append(considered, l)
		}
	}
	if len(considered) == 0 {
		considered = labels
	}
	var rejecting, doubtful *screening.Label
	for i, l := range considered {
		if slices.Contains(rejectLabels, l.Name) && l.Confidence >= rejectAt && (rejecting == nil || l.Confidence > rejecting.Confidence) {
			rejecting = &considered[i]
		}
		if l.Confidence >= reviewAt && (doubtful == nil || l.Confidence > doubtful.Confidence) {
			doubtful = &considered[i]
		}
	}
	switch {
	case rejecting != nil:
		return outcome{enum.PhotoReviewStatusRejected, &rejecting.Name}
	case doubtful != nil:
		return outcome{enum.PhotoReviewStatusNeedsReview, &doubtful.Name}
	}
	return outcome{Status: enum.PhotoReviewStatusApproved}
}

// Listen subscribes to the events that feed the screening (photos, chats, safety) and the purge.
func (s *Service) Listen(ctx context.Context) error {
	handlers := map[string]func(context.Context, []byte){
		photosport.TopicPhotoUploaded: on(s, s.onPhotoUploaded),
		photosport.TopicVideoUploaded: on(s, s.onVideoUploaded),
		model.TopicChatPhotoPending:   on(s, s.onChatPhoto),
		model.TopicReported:           on(s, s.onReported),
		model.TopicUserPurged:         on(s, s.onPurged),
	}
	for topic, h := range handlers {
		sub, err := s.PubSub.Subscribe(ctx, topic)
		if err != nil {
			return err
		}
		go func(sub pubsub.Subscription, h func(context.Context, []byte)) {
			for m := range sub.C() {
				h(ctx, m.Payload)
			}
		}(sub, h)
	}
	return nil
}

// on decodes a payload into T for a typed handler; a malformed payload is logged and dropped.
func on[T any](s *Service, h func(context.Context, T) error) func(context.Context, []byte) {
	return func(ctx context.Context, raw []byte) {
		var ev T
		if err := json.Unmarshal(raw, &ev); err != nil {
			s.Log.WarnContext(ctx, "moderation: bad event payload", "err", err)
			return
		}
		if err := h(ctx, ev); err != nil {
			s.Log.ErrorContext(ctx, "moderation: handling an event failed", "err", err)
		}
	}
}

func (s *Service) onPhotoUploaded(ctx context.Context, e photosport.PhotoUploaded) error {
	if e.ModerationStatus != enum.PhotoModerationStatusPending {
		return nil
	}
	return s.enqueueScreening(ctx, UnscreenedMedia{Kind: enum.PhotoReviewKindProfile, UserID: e.UserID, Photo: e.PhotoID, Key: e.StorageKey, Bucket: e.Bucket}, enum.ModerationPriorityNormal)
}

func (s *Service) onVideoUploaded(ctx context.Context, e photosport.VideoUploaded) error {
	return s.enqueueScreening(ctx, UnscreenedMedia{Kind: enum.PhotoReviewKindVideo, UserID: e.UserID, Video: e.VideoID, Key: e.StorageKey, Bucket: e.Bucket}, enum.ModerationPriorityNormal)
}

func (s *Service) onChatPhoto(ctx context.Context, e model.ChatPhotoPending) error {
	return s.enqueueScreening(ctx, UnscreenedMedia{Kind: enum.PhotoReviewKindChat, UserID: e.SenderID, Photo: "", Video: "", Key: e.StorageKey, Bucket: e.Bucket, Message: e.MessageID}, enum.ModerationPriorityNormal)
}

// onReported re-screens the approved photos and video of a member reported for
// INAPPROPRIATE_PHOTOS at urgent priority; they stay visible until a decision (MOD-10).
func (s *Service) onReported(ctx context.Context, e model.Reported) error {
	if !slices.Contains(e.Reasons, string(enum.ReportReasonInappropriatePhotos)) {
		return nil
	}
	media, err := s.Store.ApprovedMedia(ctx, e.ReportedID)
	if err != nil {
		return err
	}
	for _, m := range media {
		if err := s.enqueueScreening(ctx, m, enum.ModerationPriorityUrgent); err != nil {
			return err
		}
	}
	return nil
}

// onPurged deletes a purged member's selfies and verification rows (MOD-67).
func (s *Service) onPurged(ctx context.Context, e model.UserEvent) error {
	rows, err := s.Store.VerificationsOf(ctx, e.UserID)
	if err != nil {
		return err
	}
	for i := range rows {
		s.deleteSelfie(ctx, &rows[i])
	}
	return s.Store.DeleteVerificationsOf(ctx, e.UserID)
}

func (s *Service) enqueueScreening(ctx context.Context, m UnscreenedMedia, p enum.ModerationPriority) error {
	r := model.PhotoReview{ID: ids.New(), Kind: m.Kind, UserID: m.UserID, StorageKey: m.Key, Bucket: m.Bucket, Status: enum.PhotoReviewStatusScreening,
		Priority: p, Provider: s.Photo.Name(), CreatedAt: s.Clock.Now(), UpdatedAt: s.Clock.Now()}
	if m.Kind == enum.PhotoReviewKindVideo {
		r.Provider = s.Video.Name()
	}
	if m.Photo != "" {
		r.PhotoID = &m.Photo
	}
	if m.Video != "" {
		r.VideoID = &m.Video
	}
	if m.Message != "" {
		r.MessageID = &m.Message
	}
	if err := s.Store.CreateReview(ctx, &r); err != nil {
		return err
	}
	return s.addJob(ctx, r.ID)
}

func (s *Service) addJob(ctx context.Context, reviewID string) error {
	raw, _ := json.Marshal(screenJob{ReviewID: reviewID})
	_, err := s.Jobs.Enqueue(ctx, model.JobScreen, raw, queue.WithID("screen:"+reviewID))
	return err
}

// HandleScreen is the screening job (MOD-3): 3 attempts, then it fails closed to NEEDS_REVIEW (MOD-6).
func (s *Service) HandleScreen(ctx context.Context, job queue.Job) error {
	var j screenJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return s.Screen(ctx, j.ReviewID, job.Attempt >= ScreenAttempts)
}

// Screen runs one screening.
func (s *Service) Screen(ctx context.Context, reviewID string, lastAttempt bool) error {
	r, err := s.Store.ReviewByID(ctx, reviewID)
	if err != nil || r == nil || r.Status != enum.PhotoReviewStatusScreening {
		return err
	}
	if r.Kind == enum.PhotoReviewKindVideo {
		return s.screenVideo(ctx, r, lastAttempt)
	}
	bytesJPEG, phash, err := s.prepare(ctx, r, lastAttempt)
	if err != nil {
		return err
	}
	if phash != "" {
		matched, err := s.matchesRejected(ctx, r, phash)
		if err != nil {
			return err
		}
		if matched {
			_, err := s.decide(ctx, r, outcome{enum.PhotoReviewStatusRejected, reasonOf(model.ReasonReupload)}, decision{Phash: &phash}, "")
			return err
		}
	}
	detectFaces := false
	if r.Kind == enum.PhotoReviewKindProfile && r.PhotoID != nil {
		if detectFaces, err = s.Store.IsMainPhoto(ctx, *r.PhotoID); err != nil {
			return err
		}
	}
	var labels []screening.Label
	var faces *int
	var out outcome
	res, err := s.Photo.Screen(ctx, screening.Image{StorageKey: r.StorageKey, Bucket: r.Bucket, Bytes: bytesJPEG, DetectFaces: detectFaces})
	if err != nil {
		if !lastAttempt {
			return err
		}
		s.Log.WarnContext(ctx, "moderation: screening failed after retries", "reviewId", r.ID, "err", err)
		out = outcome{enum.PhotoReviewStatusNeedsReview, reasonOf(model.ReasonScreeningFailed)}
	} else {
		labels, faces = res.Labels, res.Faces
		out = s.Classify(labels)
		if out.Status == enum.PhotoReviewStatusApproved && detectFaces && faces != nil && *faces == 0 {
			out = outcome{enum.PhotoReviewStatusNeedsReview, reasonOf(model.ReasonNoFace)}
		}
	}
	d := decision{Labels: labels, Faces: faces}
	if phash != "" {
		d.Phash = &phash
	}
	_, err = s.decide(ctx, r, out, d, "")
	return err
}

func (s *Service) screenVideo(ctx context.Context, r *model.PhotoReview, lastAttempt bool) error {
	var out outcome
	labels, err := s.Video.Screen(ctx, r.StorageKey, r.Bucket)
	if err != nil {
		if !lastAttempt {
			return err
		}
		s.Log.WarnContext(ctx, "moderation: video screening failed after retries", "reviewId", r.ID, "err", err)
		out = outcome{enum.PhotoReviewStatusNeedsReview, reasonOf(model.ReasonScreeningFailed)}
	} else {
		out = s.Classify(labels)
	}
	_, err = s.decide(ctx, r, out, decision{Labels: labels}, "")
	return err
}

// prepare reads the original, rewrites it without metadata when this is its first screening
// (MOD-91) and returns the screening JPEG and its dHash. Unreadable or undecodable images are
// screened as uploaded (stub) or fail closed on the last attempt.
func (s *Service) prepare(ctx context.Context, r *model.PhotoReview, lastAttempt bool) ([]byte, string, error) {
	raw, err := s.Objects.Get(ctx, r.StorageKey)
	if err != nil {
		if !lastAttempt {
			return nil, "", err
		}
		s.Log.WarnContext(ctx, "moderation: reading the original failed", "key", r.StorageKey, "err", err)
		return nil, "", nil
	}
	clean := raw
	if norm, err := s.Photos.NormalizeOriginal(ctx, raw); err != nil {
		s.Log.WarnContext(ctx, "moderation: normalizing the original failed", "key", r.StorageKey, "err", err)
	} else {
		clean = norm.Data
		if r.Priority == enum.ModerationPriorityNormal {
			if err := s.Objects.Put(ctx, r.StorageKey, norm.Data, norm.ContentType); err != nil {
				s.Log.WarnContext(ctx, "moderation: rewriting the original failed", "key", r.StorageKey, "err", err)
			} else if r.PhotoID != nil {
				if err := s.Store.RewriteOriginal(ctx, *r.PhotoID, r.StorageKey, norm.ContentType, len(norm.Data), norm.Width, norm.Height); err != nil {
					s.Log.WarnContext(ctx, "moderation: updating the photo row failed", "photoId", *r.PhotoID, "err", err)
				}
			}
		}
	}
	img, err := s.Images.Process(ctx, bytes.NewReader(clean), imageproc.Options{Format: imageproc.FormatJPEG, Quality: screeningQuality, MaxWidth: screeningMaxSide, MaxHeight: screeningMaxSide})
	if err != nil {
		s.Log.WarnContext(ctx, "moderation: preparing the screening image failed", "key", r.StorageKey, "err", err)
		return nil, "", nil
	}
	phash, err := dHash(img.Data)
	if err != nil {
		phash = ""
	}
	return img.Data, phash, nil
}

func (s *Service) matchesRejected(ctx context.Context, r *model.PhotoReview, phash string) (bool, error) {
	hashes, err := s.Store.RejectedHashes(ctx, r.UserID, r.ID, 500)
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

// decision is what a screening records next to the outcome.
type decision struct {
	Labels []screening.Label
	Faces  *int
	Phash  *string
}

// decide records an outcome: the review row, the photo or video status, the claim; then the
// rejected copy, the chat photo, the automatic-rejection flag and the event follow the commit.
func (s *Service) decide(ctx context.Context, r *model.PhotoReview, out outcome, d decision, moderatorID string) (*model.PhotoReview, error) {
	now := s.Clock.Now()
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
	err := s.Store.InTx(ctx, func(ctx context.Context) error {
		if err := s.Store.UpdateReview(ctx, r); err != nil {
			return err
		}
		if out.Status == enum.PhotoReviewStatusNeedsReview {
			return nil
		}
		if r.PhotoID != nil || r.VideoID != nil {
			status, reason := enum.PhotoModerationStatusApproved, (*string)(nil)
			if out.Status == enum.PhotoReviewStatusRejected {
				status, reason = enum.PhotoModerationStatusRejected, out.Reason
			}
			var err error
			if mediaBefore, err = s.Store.SetMediaStatus(ctx, r, status, reason, now); err != nil {
				return err
			}
		}
		return s.Store.DropClaims(ctx, enum.QueueItemTypePhoto, []string{r.ID})
	})
	if err != nil {
		return nil, err
	}
	if out.Status == enum.PhotoReviewStatusRejected {
		s.hold(ctx, r)
	}
	if r.MessageID != nil && out.Status != enum.PhotoReviewStatusNeedsReview {
		if err := s.Chats.ResolvePhoto(ctx, *r.MessageID, out.Status == enum.PhotoReviewStatusApproved); err != nil {
			s.Log.ErrorContext(ctx, "moderation: resolving a chat photo failed", "messageId", *r.MessageID, "err", err)
		}
	}
	if moderatorID != "" {
		action := actionPhotoApprove
		if out.Status == enum.PhotoReviewStatusRejected {
			action = actionPhotoReject
		}
		entityID := first(r.PhotoID, r.VideoID, r.MessageID)
		_ = s.record(ctx, auditEvent{Actor: moderatorID, Action: action, Entity: entityPhoto, EntityID: entityID, Target: r.UserID,
			Before: map[string]any{"reviewStatus": prevStatus, "photoStatus": mediaBefore},
			After:  map[string]any{"reviewStatus": out.Status, "reason": out.Reason, "reviewId": r.ID, "kind": r.Kind, "userId": r.UserID}})
	} else if out.Status == enum.PhotoReviewStatusRejected {
		s.checkRejections(ctx, r.UserID)
	}
	s.publish(ctx, model.TopicPhotoDecided, model.PhotoDecided{ReviewID: r.ID, Kind: r.Kind, UserID: r.UserID, PhotoID: r.PhotoID, MessageID: r.MessageID, VideoID: r.VideoID, Status: out.Status, Automatic: moderatorID == ""})
	return r, nil
}

func first(ps ...*string) string {
	for _, p := range ps {
		if p != nil {
			return *p
		}
	}
	return ""
}

// hold copies a rejected image to moderation/rejected/<review id>: it survives the owner deleting
// the photo (MOD-7).
func (s *Service) hold(ctx context.Context, r *model.PhotoReview) {
	if r.HeldKey != nil {
		return
	}
	key := "moderation/rejected/" + r.ID
	if err := s.Objects.Copy(ctx, r.StorageKey, key); err != nil {
		s.Log.WarnContext(ctx, "moderation: keeping a rejected image failed", "reviewId", r.ID, "err", err)
		return
	}
	bucket := r.Bucket
	r.HeldKey, r.HeldBucket = &key, &bucket
	if err := s.Store.UpdateReview(ctx, r); err != nil {
		s.Log.WarnContext(ctx, "moderation: recording a rejected copy failed", "reviewId", r.ID, "err", err)
	}
}

// checkRejections flags a member with 3 automatic rejections in 24 h (MOD-9).
func (s *Service) checkRejections(ctx context.Context, userID string) {
	n, err := s.Store.AutoRejectionsSince(ctx, userID, s.Clock.Now().Add(-model.AutoRejectionsWindow))
	if err != nil {
		s.Log.WarnContext(ctx, "moderation: counting rejections failed", "userId", userID, "err", err)
		return
	}
	if n >= model.AutoRejectionsToFlag {
		if err := s.Flags.RaiseFlag(ctx, userID, enum.UserFlagTypePhotoRejections, enum.ModerationPriorityNormal, map[string]any{"rejections": n}); err != nil {
			s.Log.WarnContext(ctx, "moderation: raising a flag failed", "userId", userID, "err", err)
		}
	}
}

// PhotoItem is a screening in the photo queue (MOD-14, MOD-74).
type PhotoItem struct {
	ID              string                  `json:"id"`
	Kind            enum.PhotoReviewKind    `json:"kind" enum:"PROFILE,CHAT,VIDEO"`
	Status          enum.PhotoReviewStatus  `json:"status" enum:"SCREENING,NEEDS_REVIEW,APPROVED,REJECTED"`
	Priority        enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	PhotoID         *string                 `json:"photoId"`
	MessageID       *string                 `json:"messageId"`
	VideoID         *string                 `json:"videoId"`
	UserID          string                  `json:"userId"`
	Provider        string                  `json:"provider"`
	Labels          []screening.Label       `json:"labels"`
	TopConfidence   *float64                `json:"topConfidence"`
	Reason          *string                 `json:"reason"`
	FaceCount       *int                    `json:"faceCount"`
	ImageURL        string                  `json:"imageUrl" doc:"Signed URL; the clip for kind VIDEO"`
	OwnerRejections int                     `json:"ownerRejections"`
	ReviewedBy      *string                 `json:"reviewedBy"`
	ReviewedAt      *time.Time              `json:"reviewedAt"`
	CreatedAt       time.Time               `json:"createdAt"`
	Claim           *Claim                  `json:"claim"`
}

func (s *Service) photoItem(ctx context.Context, r model.PhotoReview, rejections int, claim *Claim) PhotoItem {
	key := r.StorageKey
	if r.HeldKey != nil {
		key = *r.HeldKey
	}
	url, err := s.Signer.PresignGet(ctx, key, model.ImageURLTTL)
	if err != nil {
		s.Log.WarnContext(ctx, "moderation: signing a queue image failed", "reviewId", r.ID, "err", err)
	}
	labels := []screening.Label{}
	if r.Labels != nil {
		_ = json.Unmarshal([]byte(*r.Labels), &labels)
	}
	return PhotoItem{ID: r.ID, Kind: r.Kind, Status: r.Status, Priority: r.Priority, PhotoID: r.PhotoID, MessageID: r.MessageID, VideoID: r.VideoID,
		UserID: r.UserID, Provider: r.Provider, Labels: labels, TopConfidence: r.TopConfidence, Reason: r.Reason, FaceCount: r.FaceCount, ImageURL: url,
		OwnerRejections: rejections, ReviewedBy: r.ReviewedByID, ReviewedAt: r.ReviewedAt, CreatedAt: r.CreatedAt, Claim: claim}
}

// PhotoQueue lists screenings that need a moderator: urgent first, then oldest (MOD-13).
func (s *Service) PhotoQueue(ctx context.Context, in paging.Input) (paging.Page[PhotoItem], error) {
	offset, err := offsetOf(in)
	if err != nil {
		return paging.Page[PhotoItem]{}, err
	}
	rows, err := s.Store.NeedsReview(ctx, offset, in.Size()+1)
	if err != nil {
		return paging.Page[PhotoItem]{}, err
	}
	page := rows[:min(len(rows), in.Size())]
	owners := make([]string, len(page))
	reviewIDs := make([]string, len(page))
	for i, r := range page {
		owners[i], reviewIDs[i] = r.UserID, r.ID
	}
	rejected, err := s.Store.RejectedCountByOwner(ctx, owners)
	if err != nil {
		return paging.Page[PhotoItem]{}, err
	}
	claims, err := s.claimsFor(ctx, enum.QueueItemTypePhoto, reviewIDs)
	if err != nil {
		return paging.Page[PhotoItem]{}, err
	}
	items := make([]PhotoItem, 0, len(rows))
	for _, r := range page {
		var c *Claim
		if v, ok := claims[r.ID]; ok {
			c = &v
		}
		items = append(items, s.photoItem(ctx, r, rejected[r.UserID], c))
	}
	if len(rows) > in.Size() {
		items = append(items, PhotoItem{})
	}
	return offsetPage(items, in, offset)
}

// ReviewPhoto is a moderator's decision on a queued screening (MOD-15).
func (s *Service) ReviewPhoto(ctx context.Context, actorID, reviewID string, decisionOf enum.ModerationDecision, reason string) (PhotoItem, error) {
	r, err := s.Store.ReviewByID(ctx, reviewID)
	if err != nil {
		return PhotoItem{}, err
	}
	if r == nil {
		return PhotoItem{}, model.ErrNotFound
	}
	if r.Status != enum.PhotoReviewStatusNeedsReview && r.Status != enum.PhotoReviewStatusScreening {
		return PhotoItem{}, model.ErrAlreadyResolved
	}
	key := strings.TrimSpace(reason)
	if decisionOf == enum.ModerationDecisionReject && key == "" {
		return PhotoItem{}, model.ErrReasonRequired
	}
	if err := s.assertFree(ctx, actorID, enum.QueueItemTypePhoto, []string{r.ID}); err != nil {
		return PhotoItem{}, err
	}
	out := outcome{Status: enum.PhotoReviewStatusApproved}
	if decisionOf == enum.ModerationDecisionReject {
		out = outcome{enum.PhotoReviewStatusRejected, &key}
	}
	updated, err := s.decide(ctx, r, out, decision{}, actorID)
	if err != nil {
		return PhotoItem{}, err
	}
	return s.photoItem(ctx, *updated, 0, nil), nil
}

// SweepScreening re-adds lost jobs and screens pending media that has no screening row (MOD-3, MOD-30).
func (s *Service) SweepScreening(ctx context.Context) error {
	cutoff := s.Clock.Now().Add(-model.SweepMinAge)
	stuck, err := s.Store.StuckScreenings(ctx, cutoff, 500)
	if err != nil {
		return err
	}
	for _, r := range stuck {
		if err := s.addJob(ctx, r.ID); err != nil {
			return err
		}
	}
	pending, err := s.Store.PendingWithoutReview(ctx, cutoff, 400)
	if err != nil {
		return err
	}
	for _, m := range pending {
		if err := s.enqueueScreening(ctx, m, enum.ModerationPriorityNormal); err != nil {
			return err
		}
	}
	return nil
}

// PurgeRejected deletes the rejected copy 30 days after the decision and takes a profile photo or
// video that is still rejected off the profile (MOD-7).
func (s *Service) PurgeRejected(ctx context.Context) error {
	rows, err := s.Store.RejectedDue(ctx, s.Clock.Now().Add(-model.RejectedRetention), 500)
	if err != nil {
		return err
	}
	for i := range rows {
		r := &rows[i]
		if err := s.purgeOne(ctx, r); err != nil {
			s.Log.WarnContext(ctx, "moderation: purging a rejected image failed", "reviewId", r.ID, "err", err)
		}
	}
	return nil
}

func (s *Service) purgeOne(ctx context.Context, r *model.PhotoReview) error {
	if r.HeldKey != nil {
		if err := s.Signer.Delete(ctx, *r.HeldKey); err != nil {
			return err
		}
	}
	var err error
	switch {
	case r.Kind == enum.PhotoReviewKindProfile && r.PhotoID != nil:
		_, err = s.Photos.RemoveRejected(ctx, *r.PhotoID)
	case r.Kind == enum.PhotoReviewKindVideo && r.VideoID != nil:
		_, err = s.Photos.RemoveRejectedVideo(ctx, *r.VideoID)
	}
	if err != nil {
		return err
	}
	now := s.Clock.Now()
	r.PurgedAt = &now
	return s.Store.UpdateReview(ctx, r)
}
