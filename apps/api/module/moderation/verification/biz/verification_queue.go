package biz

import (
	"context"
	"slices"
	"strings"
	"time"

	"api/common/paging"
	"api/internal/enum"
	modbiz "api/module/moderation/biz"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

// VerificationQueueStore is what the queue needs from storage.
type VerificationQueueStore interface {
	PendingVerifications(ctx context.Context, offset, limit int) ([]model.Verification, error)
	RejectedVerifications(ctx context.Context, userIDs []string) (map[string]int, error)
}

// ReferencePhoto is a signed reference photo shown next to the selfie.
type ReferencePhoto struct {
	ID  string
	URL string
}

// RequestView is a request as the admin queue shows it (MOD-64).
type RequestView struct {
	ID                 string
	UserID             string
	UserName           *string
	Pose               enum.VerificationPose
	SelfieURL          *string
	Photos             []ReferencePhoto
	PreviousRejections int
	Provider           *string
	Similarity         *float64
	Method             *enum.VerificationMethod
	Status             string
	Reason             *string
	SubmittedAt        *time.Time
	DecidedAt          *time.Time
	Claim              *modbiz.Claim
}

// VerificationQueue lists PENDING requests oldest first (MOD-64).
type VerificationQueue struct {
	store VerificationQueueStore
	d     Deps
}

// NewVerificationQueue returns the use case.
func NewVerificationQueue(store VerificationQueueStore, d Deps) *VerificationQueue {
	return &VerificationQueue{store: store, d: d}
}

// Run reads one page.
func (u *VerificationQueue) Run(ctx context.Context, in paging.Input) (paging.Page[RequestView], error) {
	offset, err := modbiz.OffsetOf(in)
	if err != nil {
		return paging.Page[RequestView]{}, err
	}
	rows, err := u.store.PendingVerifications(ctx, offset, in.Size()+1)
	if err != nil {
		return paging.Page[RequestView]{}, err
	}
	page := rows[:min(len(rows), in.Size())]
	rids := make([]string, len(page))
	for i, v := range page {
		rids[i] = v.ID
	}
	claims, err := u.d.Claims.ClaimsFor(ctx, enum.QueueItemTypeVerification, rids)
	if err != nil {
		return paging.Page[RequestView]{}, err
	}
	items, err := viewsOf(ctx, u.store, u.d, page, claims)
	if err != nil {
		return paging.Page[RequestView]{}, err
	}
	if len(rows) > in.Size() {
		items = append(items, RequestView{})
	}
	return modbiz.OffsetPage(items, in, offset)
}

// viewsOf are requests as the queue shows them: the member's name, earlier rejections and the
// signed selfie and reference photos, with one read of each for all rows.
func viewsOf(ctx context.Context, store VerificationQueueStore, d Deps, rows []model.Verification, claims map[string]modbiz.Claim) ([]RequestView, error) {
	userIDs := make([]string, len(rows))
	var photoIDs []string
	for i, v := range rows {
		userIDs[i] = v.UserID
		photoIDs = append(photoIDs, v.PhotoIDs...)
	}
	states, err := d.Members.States(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	rejected, err := store.RejectedVerifications(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	photos, err := d.Photos.ApprovedPhotos(ctx, photoIDs)
	if err != nil {
		return nil, err
	}
	byID := map[string]photosport.ModerationMedia{}
	for _, p := range photos {
		byID[p.ID] = p
	}
	out := make([]RequestView, len(rows))
	for i, v := range rows {
		st := states[v.UserID]
		name := st.FirstName
		if name == nil || strings.TrimSpace(*name) == "" {
			name = st.Name
		}
		item := RequestView{ID: v.ID, UserID: v.UserID, UserName: name, Pose: enum.VerificationPose(v.Pose), Photos: []ReferencePhoto{},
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
			if u, err := d.Signer.PresignGet(ctx, *v.StorageKey, model.ImageURLTTL); err == nil {
				item.SelfieURL = &u
			}
		}
		refs := make([]photosport.ModerationMedia, 0, len(v.PhotoIDs))
		for _, id := range v.PhotoIDs {
			if p, ok := byID[id]; ok {
				refs = append(refs, p)
			}
		}
		slices.SortFunc(refs, func(a, b photosport.ModerationMedia) int { return a.Position - b.Position })
		for _, p := range refs {
			if u, err := d.Signer.PresignGet(ctx, p.StorageKey, model.ImageURLTTL); err == nil {
				item.Photos = append(item.Photos, ReferencePhoto{ID: p.ID, URL: u})
			}
		}
		if c, ok := claims[v.ID]; ok {
			item.Claim = &c
		}
		out[i] = item
	}
	return out, nil
}
