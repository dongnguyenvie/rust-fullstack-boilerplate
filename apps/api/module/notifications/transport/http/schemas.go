package http

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/notifications/biz"
	"api/module/notifications/model"
)

// OKOutput is the output of an operation that answers {ok}.
type OKOutput struct {
	Body struct {
		OK bool `json:"ok"`
	}
}

func ok() *OKOutput {
	out := &OKOutput{}
	out.Body.OK = true
	return out
}

func meta(ctx context.Context) biz.Meta {
	c := reqctx.ClientFrom(ctx)
	return biz.Meta{IP: c.IP, UserAgent: c.UserAgent}
}

// adminActor is the signed-in staff account and the client of the request.
func adminActor(ctx context.Context) (string, biz.Meta, error) {
	a, found := reqctx.AdminFrom(ctx)
	if !found {
		return "", biz.Meta{}, apperror.Unauthenticated("admin sign-in required")
	}
	return a.AdminID, meta(ctx), nil
}

// memberOp is the operation of a signed-in member.
func (h *Handler) memberOp(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// adminOp is the operation of a staff account allowed to write campaigns (ADM-34, MKT-7..13, MKT-19).
func (h *Handler) adminOp(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{adminTag},
		Security:    middleware.AdminSecurity,
		Middlewares: huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, enum.PermissionKeyCampaignWrite)},
	}
}

// NotificationPreferences are the per-type push toggles (NTF-13).
type NotificationPreferences struct {
	NewMatch       bool `json:"newMatch"`
	NewMessage     bool `json:"newMessage"`
	SuperLike      bool `json:"superLike"`
	AccountUpdates bool `json:"accountUpdates"`
}

// NotificationPreferencesOutput is the output of notificationPreferences and updateNotificationPreferences.
type NotificationPreferencesOutput struct {
	Body struct {
		Preferences NotificationPreferences `json:"preferences"`
	}
}

func preferencesOut(p model.Preferences) *NotificationPreferencesOutput {
	out := &NotificationPreferencesOutput{}
	out.Body.Preferences = NotificationPreferences{NewMatch: p.NewMatch, NewMessage: p.NewMessage, SuperLike: p.SuperLike, AccountUpdates: p.AccountUpdates}
	return out
}

// MarketingConsent is the marketing email consent of a member.
type MarketingConsent struct {
	OptIn     bool                         `json:"optIn"`
	ChangedAt *time.Time                   `json:"changedAt"`
	Source    *enum.MarketingConsentSource `json:"source" enum:"SETTINGS,ONBOARDING,UNSUBSCRIBE_LINK,ONE_CLICK,BOUNCE,COMPLAINT"`
}

// MarketingEmailConsentOutput is the output of marketingEmailConsent and setMarketingEmailOptIn.
type MarketingEmailConsentOutput struct {
	Body struct {
		Consent MarketingConsent `json:"consent"`
	}
}

func consentOut(c biz.ConsentState) *MarketingEmailConsentOutput {
	out := &MarketingEmailConsentOutput{}
	out.Body.Consent = MarketingConsent{OptIn: c.OptIn, ChangedAt: c.ChangedAt, Source: c.Source}
	return out
}

// CampaignStats are the counts of a campaign's deliveries (MKT-18).
type CampaignStats struct {
	Recipients int `json:"recipients"`
	Queued     int `json:"queued"`
	Sent       int `json:"sent"`
	Skipped    int `json:"skipped"`
	Failed     int `json:"failed"`
	Opened     int `json:"opened"`
}

// Campaign is a campaign as the admin console sees it.
type Campaign struct {
	ID          string               `json:"id"`
	Name        string               `json:"name"`
	Segment     enum.CampaignSegment `json:"segment" enum:"ALL_OPTED_IN,INACTIVE_14_DAYS,INACTIVE_30_DAYS,NO_PHOTOS"`
	Status      enum.CampaignStatus  `json:"status" enum:"DRAFT,SCHEDULED,SENDING,SENT,CANCELLED"`
	SubjectEn   string               `json:"subjectEn"`
	SubjectVi   string               `json:"subjectVi"`
	PreviewEn   string               `json:"previewEn"`
	PreviewVi   string               `json:"previewVi"`
	BodyEn      string               `json:"bodyEn"`
	BodyVi      string               `json:"bodyVi"`
	CtaLabelEn  *string              `json:"ctaLabelEn"`
	CtaLabelVi  *string              `json:"ctaLabelVi"`
	CtaURL      *string              `json:"ctaUrl"`
	ScheduledAt *time.Time           `json:"scheduledAt"`
	StartedAt   *time.Time           `json:"startedAt"`
	FinishedAt  *time.Time           `json:"finishedAt"`
	CreatedAt   time.Time            `json:"createdAt"`
	UpdatedAt   time.Time            `json:"updatedAt"`
	Stats       CampaignStats        `json:"stats"`
}

func campaignOf(c biz.Campaign) Campaign {
	s := c.Stats
	return Campaign{
		ID: c.ID, Name: c.Name, Segment: c.Segment, Status: c.Status, SubjectEn: c.SubjectEn, SubjectVi: c.SubjectVi,
		PreviewEn: c.PreviewEn, PreviewVi: c.PreviewVi, BodyEn: c.BodyEn, BodyVi: c.BodyVi,
		CtaLabelEn: c.CtaLabelEn, CtaLabelVi: c.CtaLabelVi, CtaURL: c.CtaURL,
		ScheduledAt: c.ScheduledAt, StartedAt: c.StartedAt, FinishedAt: c.FinishedAt,
		CreatedAt: c.CreatedAt, UpdatedAt: c.UpdatedAt,
		Stats: CampaignStats{Recipients: s.Recipients, Queued: s.Queued, Sent: s.Sent, Skipped: s.Skipped, Failed: s.Failed, Opened: s.Opened},
	}
}

// AdminCampaignOutput is the output of every operation that answers one campaign.
type AdminCampaignOutput struct {
	Body struct {
		Campaign Campaign `json:"campaign"`
	}
}

func campaignOut(c biz.Campaign, err error) (*AdminCampaignOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &AdminCampaignOutput{}
	out.Body.Campaign = campaignOf(c)
	return out, nil
}

// CampaignContent is the whole content of a campaign (MKT-7): both locales required, the body is plain text.
type CampaignContent struct {
	Name       string               `json:"name" minLength:"1" maxLength:"120"`
	Segment    enum.CampaignSegment `json:"segment" enum:"ALL_OPTED_IN,INACTIVE_14_DAYS,INACTIVE_30_DAYS,NO_PHOTOS"`
	SubjectEn  string               `json:"subjectEn" minLength:"1" maxLength:"150"`
	SubjectVi  string               `json:"subjectVi" minLength:"1" maxLength:"150"`
	PreviewEn  string               `json:"previewEn,omitempty" maxLength:"200"`
	PreviewVi  string               `json:"previewVi,omitempty" maxLength:"200"`
	BodyEn     string               `json:"bodyEn" minLength:"1" maxLength:"5000"`
	BodyVi     string               `json:"bodyVi" minLength:"1" maxLength:"5000"`
	CtaLabelEn string               `json:"ctaLabelEn,omitempty" maxLength:"40"`
	CtaLabelVi string               `json:"ctaLabelVi,omitempty" maxLength:"40"`
	CtaURL     string               `json:"ctaUrl,omitempty" maxLength:"500" format:"uri"`
}

func (c CampaignContent) input() biz.CampaignInput {
	return biz.CampaignInput{
		Name: c.Name, Segment: c.Segment, SubjectEn: c.SubjectEn, SubjectVi: c.SubjectVi, PreviewEn: c.PreviewEn,
		PreviewVi: c.PreviewVi, BodyEn: c.BodyEn, BodyVi: c.BodyVi, CtaLabelEn: c.CtaLabelEn, CtaLabelVi: c.CtaLabelVi, CtaURL: c.CtaURL,
	}
}

// CampaignIDInput names a campaign.
type CampaignIDInput struct {
	ID string `path:"id" format:"uuid"`
}
