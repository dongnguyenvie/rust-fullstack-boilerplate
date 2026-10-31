package biz

import (
	"context"

	"api/internal/enum"
)

// AudienceSizeStore is what the audience count needs from storage.
type AudienceSizeStore interface {
	audienceStore
}

// AudienceSize is MKT-8: the members a segment would reach right now.
type AudienceSize struct{ audience audience }

// NewAudienceSize returns the use case.
func NewAudienceSize(store AudienceSizeStore, d Deps) *AudienceSize {
	return &AudienceSize{audience: audience{store, d}}
}

// Run counts the segment.
func (u *AudienceSize) Run(ctx context.Context, segment enum.CampaignSegment) (int, error) {
	return u.audience.count(ctx, segment)
}
