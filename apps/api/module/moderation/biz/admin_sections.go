package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
)

// OnBanListSection is the "banList" block of a member's detail page.
type OnBanListSection struct {
	OnBanList bool `json:"onBanList" doc:"The member's email, phone or sign-in subject is on the ban list"`
}

// OnBanList reports whether any identity of the member is on the ban list (MOD-20).
func (s *Service) OnBanList(ctx context.Context, userID string) (OnBanListSection, error) {
	values, err := s.Accounts.IdentityValues(ctx, userID)
	if err != nil {
		return OnBanListSection{}, err
	}
	hashes := make([]string, 0, len(values))
	for _, v := range values {
		val := v.Value
		if v.Kind == "email" {
			val = canonicalEmail(val)
		}
		hashes = append(hashes, s.hash(val))
	}
	if len(hashes) == 0 {
		return OnBanListSection{}, nil
	}
	e, err := s.Store.FindBanEntry(ctx, hashes)
	return OnBanListSection{OnBanList: e != nil}, err
}

// PhotoScreening is the newest screening of one profile photo.
type PhotoScreening struct {
	PhotoID       string                 `json:"photoId"`
	Status        enum.PhotoReviewStatus `json:"status" enum:"SCREENING,NEEDS_REVIEW,APPROVED,REJECTED"`
	Labels        json.RawMessage        `json:"labels" type:"array" nullable:"true" doc:"Labels with confidence, as stored by the screening step"`
	TopConfidence *float64               `json:"topConfidence"`
	Reason        *string                `json:"reason"`
	ReviewedAt    *time.Time             `json:"reviewedAt"`
	CreatedAt     time.Time              `json:"createdAt"`
}

// PhotoScreenings lists the newest screening of each profile photo of a member.
func (s *Service) PhotoScreenings(ctx context.Context, userID string) ([]PhotoScreening, error) {
	rows, err := s.Store.PhotoReviewsOf(ctx, userID)
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	out := []PhotoScreening{}
	for _, r := range rows {
		if r.PhotoID == nil || seen[*r.PhotoID] {
			continue
		}
		seen[*r.PhotoID] = true
		p := PhotoScreening{PhotoID: *r.PhotoID, Status: r.Status, TopConfidence: r.TopConfidence, Reason: r.Reason, ReviewedAt: r.ReviewedAt, CreatedAt: r.CreatedAt}
		if r.Labels != nil {
			p.Labels = json.RawMessage(*r.Labels)
		}
		out = append(out, p)
	}
	return out, nil
}
