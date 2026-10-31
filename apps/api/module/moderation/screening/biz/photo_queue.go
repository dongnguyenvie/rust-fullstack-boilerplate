package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/paging"
	"api/component/screening"
	"api/internal/enum"
	modbiz "api/module/moderation/biz"
	"api/module/moderation/model"
)

// PhotoQueueStore is what the photo queue needs from storage.
type PhotoQueueStore interface {
	NeedsReview(ctx context.Context, offset, limit int) ([]model.PhotoReview, error)
	RejectedCountByOwner(ctx context.Context, ownerIDs []string) (map[string]int, error)
}

// PhotoView is a screening as the photo queue shows it (MOD-14, MOD-74).
type PhotoView struct {
	ID            string
	Kind          enum.PhotoReviewKind
	Status        enum.PhotoReviewStatus
	Priority      enum.ModerationPriority
	PhotoID       *string
	MessageID     *string
	VideoID       *string
	UserID        string
	Provider      string
	Labels        []screening.Label
	TopConfidence *float64
	Reason        *string
	FaceCount     *int
	// ImageURL is signed; the clip for kind VIDEO, the kept copy once rejected.
	ImageURL        string
	OwnerRejections int
	ReviewedBy      *string
	ReviewedAt      *time.Time
	CreatedAt       time.Time
	Claim           *modbiz.Claim
}

// PhotoQueue lists screenings that need a moderator: urgent first, then oldest (MOD-13).
type PhotoQueue struct {
	store PhotoQueueStore
	d     Deps
}

// NewPhotoQueue returns the use case.
func NewPhotoQueue(store PhotoQueueStore, d Deps) *PhotoQueue { return &PhotoQueue{store: store, d: d} }

// Run reads one page.
func (u *PhotoQueue) Run(ctx context.Context, in paging.Input) (paging.Page[PhotoView], error) {
	offset, err := modbiz.OffsetOf(in)
	if err != nil {
		return paging.Page[PhotoView]{}, err
	}
	rows, err := u.store.NeedsReview(ctx, offset, in.Size()+1)
	if err != nil {
		return paging.Page[PhotoView]{}, err
	}
	page := rows[:min(len(rows), in.Size())]
	owners := make([]string, len(page))
	reviewIDs := make([]string, len(page))
	for i, r := range page {
		owners[i], reviewIDs[i] = r.UserID, r.ID
	}
	rejected, err := u.store.RejectedCountByOwner(ctx, owners)
	if err != nil {
		return paging.Page[PhotoView]{}, err
	}
	claims, err := u.d.Claims.ClaimsFor(ctx, enum.QueueItemTypePhoto, reviewIDs)
	if err != nil {
		return paging.Page[PhotoView]{}, err
	}
	items := make([]PhotoView, 0, len(rows))
	for _, r := range page {
		var c *modbiz.Claim
		if v, ok := claims[r.ID]; ok {
			c = &v
		}
		items = append(items, viewOf(ctx, u.d, r, rejected[r.UserID], c))
	}
	if len(rows) > in.Size() {
		items = append(items, PhotoView{})
	}
	return modbiz.OffsetPage(items, in, offset)
}

// viewOf is a review as the queue shows it, with its image signed.
func viewOf(ctx context.Context, d Deps, r model.PhotoReview, rejections int, claim *modbiz.Claim) PhotoView {
	key := r.StorageKey
	if r.HeldKey != nil {
		key = *r.HeldKey
	}
	url, err := d.Signer.PresignGet(ctx, key, model.ImageURLTTL)
	if err != nil {
		d.Log.WarnContext(ctx, "moderation: signing a queue image failed", "reviewId", r.ID, "err", err)
	}
	labels := []screening.Label{}
	if r.Labels != nil {
		_ = json.Unmarshal([]byte(*r.Labels), &labels)
	}
	return PhotoView{ID: r.ID, Kind: r.Kind, Status: r.Status, Priority: r.Priority, PhotoID: r.PhotoID, MessageID: r.MessageID, VideoID: r.VideoID,
		UserID: r.UserID, Provider: r.Provider, Labels: labels, TopConfidence: r.TopConfidence, Reason: r.Reason, FaceCount: r.FaceCount, ImageURL: url,
		OwnerRejections: rejections, ReviewedBy: r.ReviewedByID, ReviewedAt: r.ReviewedAt, CreatedAt: r.CreatedAt, Claim: claim}
}
