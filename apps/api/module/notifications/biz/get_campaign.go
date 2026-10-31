package biz

import "context"

// GetCampaignStore is what reading a campaign needs from storage.
type GetCampaignStore interface {
	CampaignReaderStore
}

// GetCampaign is one campaign with its stats.
type GetCampaign struct{ reader campaignReader }

// NewGetCampaign returns the use case.
func NewGetCampaign(store GetCampaignStore, _ Deps) *GetCampaign {
	return &GetCampaign{reader: campaignReader{store}}
}

// Run returns the campaign, or ErrCampaignNotFound.
func (u *GetCampaign) Run(ctx context.Context, id string) (Campaign, error) {
	return u.reader.get(ctx, id)
}
