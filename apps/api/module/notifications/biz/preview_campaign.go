package biz

import "context"

// PreviewCampaignStore is what previewing a campaign needs from storage.
type PreviewCampaignStore interface {
	CampaignReaderStore
}

// CampaignPreview is the rendered email in one locale (MKT-13).
type CampaignPreview struct{ Subject, HTML string }

// PreviewCampaign renders a campaign without sending it.
type PreviewCampaign struct {
	d      Deps
	reader campaignReader
	key    unsubscribeKey
}

// NewPreviewCampaign returns the use case.
func NewPreviewCampaign(store PreviewCampaignStore, d Deps) *PreviewCampaign {
	return &PreviewCampaign{d: d, reader: campaignReader{store}, key: unsubscribeKey(d.Config.UnsubscribeSecret)}
}

// Run renders the campaign in the locale.
func (u *PreviewCampaign) Run(ctx context.Context, id, locale string) (CampaignPreview, error) {
	c, err := u.reader.find(ctx, id)
	if err != nil {
		return CampaignPreview{}, err
	}
	r, err := u.d.Mail.Renderer().Render("marketing-campaign", campaignProps(u.d.Config, c, locale, "", u.key.sign("test-"+id)))
	if err != nil {
		return CampaignPreview{}, err
	}
	return CampaignPreview{Subject: r.Subject, HTML: r.HTML}, nil
}
