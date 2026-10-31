package biz

import (
	"context"
	"fmt"

	"api/component/mailer/templates"
	"api/module/notifications/model"
)

// Admins reads the staff accounts (admin).
type Admins interface {
	AdminEmail(ctx context.Context, adminID string) (string, bool, error)
}

// TestSendCampaignStore is what a test send needs from storage.
type TestSendCampaignStore interface {
	CampaignReaderStore
}

// TestSendCampaign is MKT-13: to the admin's own address, `[TEST]` subject, inert unsubscribe link,
// no stats.
type TestSendCampaign struct {
	d      Deps
	reader campaignReader
	key    unsubscribeKey
}

// NewTestSendCampaign returns the use case.
func NewTestSendCampaign(store TestSendCampaignStore, d Deps) *TestSendCampaign {
	return &TestSendCampaign{d: d, reader: campaignReader{store}, key: unsubscribeKey(d.Config.UnsubscribeSecret)}
}

// Run sends the campaign to the admin.
func (u *TestSendCampaign) Run(ctx context.Context, actorID, id, locale string, m Meta) error {
	c, err := u.reader.find(ctx, id)
	if err != nil {
		return err
	}
	to, ok, err := u.d.Admins.AdminEmail(ctx, actorID)
	if err != nil {
		return err
	}
	if !ok || to == "" {
		return model.ErrNoTestRecipient
	}
	props := campaignProps(u.d.Config, c, locale, "", u.key.sign("test-"+id))
	props["subject"] = "[TEST] " + fmt.Sprint(props["subject"])
	if err := u.d.Mail.Send(ctx, "marketing-campaign", to, props, templates.From(u.d.Config.MarketingFrom)); err != nil {
		return err
	}
	auditCampaign(ctx, u.d.Audit, actorID, model.AuditActionCampaignTest, id, nil, map[string]any{"locale": locale}, m)
	return nil
}
