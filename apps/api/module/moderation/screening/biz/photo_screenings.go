package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// PhotoScreeningsStore is what the admin section needs from storage.
type PhotoScreeningsStore interface {
	// PhotoReviewsOf are the screenings of a member's profile photos, newest first.
	PhotoReviewsOf(ctx context.Context, userID string) ([]model.PhotoReview, error)
}

// PhotoScreeningView is the newest screening of one profile photo.
type PhotoScreeningView struct {
	PhotoID string
	Status  enum.PhotoReviewStatus
	// Labels are the labels with confidence as the screening stored them; nil without.
	Labels        json.RawMessage
	TopConfidence *float64
	Reason        *string
	ReviewedAt    *time.Time
	CreatedAt     time.Time
}

// PhotoScreenings lists the newest screening of each profile photo of a member (the
// "photoScreenings" section of the admin member page).
type PhotoScreenings struct{ store PhotoScreeningsStore }

// NewPhotoScreenings returns the use case.
func NewPhotoScreenings(store PhotoScreeningsStore) *PhotoScreenings {
	return &PhotoScreenings{store: store}
}

// Run reads the member's screenings.
func (u *PhotoScreenings) Run(ctx context.Context, userID string) ([]PhotoScreeningView, error) {
	rows, err := u.store.PhotoReviewsOf(ctx, userID)
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	out := []PhotoScreeningView{}
	for _, r := range rows {
		if r.PhotoID == nil || seen[*r.PhotoID] {
			continue
		}
		seen[*r.PhotoID] = true
		p := PhotoScreeningView{PhotoID: *r.PhotoID, Status: r.Status, TopConfidence: r.TopConfidence, Reason: r.Reason, ReviewedAt: r.ReviewedAt, CreatedAt: r.CreatedAt}
		if r.Labels != nil {
			p.Labels = json.RawMessage(*r.Labels)
		}
		out = append(out, p)
	}
	return out, nil
}
