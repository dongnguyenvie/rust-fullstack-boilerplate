package http

import (
	"context"
	nethttp "net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/paging"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/notifications/biz"
	"api/module/notifications/model"
)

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
	Stats       model.CampaignStats  `json:"stats"`
}

func toCampaign(c biz.Campaign) Campaign {
	return Campaign{
		ID: c.ID, Name: c.Name, Segment: c.Segment, Status: c.Status, SubjectEn: c.SubjectEn, SubjectVi: c.SubjectVi,
		PreviewEn: c.PreviewEn, PreviewVi: c.PreviewVi, BodyEn: c.BodyEn, BodyVi: c.BodyVi,
		CtaLabelEn: c.CtaLabelEn, CtaLabelVi: c.CtaLabelVi, CtaURL: c.CtaURL,
		ScheduledAt: c.ScheduledAt, StartedAt: c.StartedAt, FinishedAt: c.FinishedAt,
		CreatedAt: c.CreatedAt, UpdatedAt: c.UpdatedAt, Stats: c.Stats,
	}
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

// AdminCampaignOutput is the output of every operation that answers one campaign.
type AdminCampaignOutput struct {
	Body struct {
		Campaign Campaign `json:"campaign"`
	}
}

func campaignOut(c biz.Campaign) *AdminCampaignOutput {
	out := &AdminCampaignOutput{}
	out.Body.Campaign = toCampaign(c)
	return out
}

// AdminCampaignsInput is the input of adminCampaigns.
type AdminCampaignsInput struct{ paging.Input }

// AdminCampaignsOutput is the output of adminCampaigns.
type AdminCampaignsOutput struct {
	Body paging.Page[Campaign]
}

// CampaignIDInput names a campaign.
type CampaignIDInput struct {
	ID string `path:"id" format:"uuid"`
}

// AdminCampaignAudienceInput is the input of adminCampaignAudience.
type AdminCampaignAudienceInput struct {
	Segment enum.CampaignSegment `query:"segment" enum:"ALL_OPTED_IN,INACTIVE_14_DAYS,INACTIVE_30_DAYS,NO_PHOTOS"`
}

// AdminCampaignAudienceOutput is the output of adminCampaignAudience (MKT-8): members the segment would reach right now.
type AdminCampaignAudienceOutput struct {
	Body struct {
		Count int `json:"count"`
	}
}

// AdminCampaignPreviewInput is the input of adminCampaignPreview.
type AdminCampaignPreviewInput struct {
	ID     string      `path:"id" format:"uuid"`
	Locale enum.Locale `query:"locale" enum:"en,vi" default:"en"`
}

// AdminCampaignPreviewOutput is the rendered email in one locale (MKT-13).
type AdminCampaignPreviewOutput struct {
	Body struct {
		Subject string `json:"subject"`
		HTML    string `json:"html"`
	}
}

// AdminCreateCampaignInput is the input of adminCreateCampaign.
type AdminCreateCampaignInput struct{ Body CampaignContent }

// AdminUpdateCampaignInput is the input of adminUpdateCampaign: the whole content is sent again; only a draft can change.
type AdminUpdateCampaignInput struct {
	ID   string `path:"id" format:"uuid"`
	Body CampaignContent
}

// AdminTestSendCampaignInput is the input of adminTestSendCampaign.
type AdminTestSendCampaignInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Locale enum.Locale `json:"locale" enum:"en,vi"`
	}
}

// AdminScheduleCampaignInput is the input of adminScheduleCampaign.
type AdminScheduleCampaignInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		ScheduledAt time.Time `json:"scheduledAt"`
	}
}

func admin(ctx context.Context) (string, biz.Meta, error) {
	a, ok := reqctx.AdminFrom(ctx)
	if !ok {
		return "", biz.Meta{}, apperror.Unauthenticated("admin sign-in required")
	}
	return a.AdminID, meta(ctx), nil
}

// RegisterAdmin adds the campaign operations (ADM-34, MKT-7..13, MKT-19).
func (h *Handler) RegisterAdmin(api huma.API) {
	mw := huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, enum.PermissionKeyCampaignWrite)}
	op := func(id, method, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{"admin-notifications"},
			Security: middleware.AdminSecurity, Middlewares: mw,
		}
	}

	huma.Register(api, op("adminCampaigns", nethttp.MethodGet, "/admin/campaigns", "Campaigns, newest first"),
		func(ctx context.Context, in *AdminCampaignsInput) (*AdminCampaignsOutput, error) {
			page, err := h.Svc.ListCampaigns(ctx, in.Input)
			if err != nil {
				return nil, err
			}
			out := &AdminCampaignsOutput{}
			out.Body.PageInfo = page.PageInfo
			out.Body.Data = make([]Campaign, len(page.Data))
			for i, c := range page.Data {
				out.Body.Data[i] = toCampaign(c)
			}
			return out, nil
		})

	huma.Register(api, op("adminCampaign", nethttp.MethodGet, "/admin/campaigns/{id}", "One campaign with its delivery stats"),
		func(ctx context.Context, in *CampaignIDInput) (*AdminCampaignOutput, error) {
			c, err := h.Svc.GetCampaign(ctx, in.ID)
			if err != nil {
				return nil, err
			}
			return campaignOut(c), nil
		})

	huma.Register(api, op("adminCampaignAudience", nethttp.MethodGet, "/admin/campaign-audiences", "Members a segment would reach now"),
		func(ctx context.Context, in *AdminCampaignAudienceInput) (*AdminCampaignAudienceOutput, error) {
			n, err := h.Svc.AudienceSize(ctx, in.Segment)
			if err != nil {
				return nil, err
			}
			out := &AdminCampaignAudienceOutput{}
			out.Body.Count = n
			return out, nil
		})

	huma.Register(api, op("adminCampaignPreview", nethttp.MethodGet, "/admin/campaigns/{id}/preview", "Rendered email of a campaign"),
		func(ctx context.Context, in *AdminCampaignPreviewInput) (*AdminCampaignPreviewOutput, error) {
			p, err := h.Svc.PreviewCampaign(ctx, in.ID, string(in.Locale))
			if err != nil {
				return nil, err
			}
			out := &AdminCampaignPreviewOutput{}
			out.Body.Subject, out.Body.HTML = p.Subject, p.HTML
			return out, nil
		})

	create := op("adminCreateCampaign", nethttp.MethodPost, "/admin/campaigns", "Create a draft campaign")
	create.DefaultStatus = nethttp.StatusCreated
	huma.Register(api, create, func(ctx context.Context, in *AdminCreateCampaignInput) (*AdminCampaignOutput, error) {
		actor, m, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		c, err := h.Svc.CreateCampaign(ctx, actor, in.Body.input(), m)
		if err != nil {
			return nil, err
		}
		return campaignOut(c), nil
	})

	huma.Register(api, op("adminUpdateCampaign", nethttp.MethodPut, "/admin/campaigns/{id}", "Change a draft campaign"),
		func(ctx context.Context, in *AdminUpdateCampaignInput) (*AdminCampaignOutput, error) {
			actor, m, err := admin(ctx)
			if err != nil {
				return nil, err
			}
			c, err := h.Svc.UpdateCampaign(ctx, actor, in.ID, in.Body.input(), m)
			if err != nil {
				return nil, err
			}
			return campaignOut(c), nil
		})

	huma.Register(api, op("adminTestSendCampaign", nethttp.MethodPost, "/admin/campaigns/{id}/test-send", "Send the campaign to the admin's own address"),
		func(ctx context.Context, in *AdminTestSendCampaignInput) (*OKOutput, error) {
			actor, m, err := admin(ctx)
			if err != nil {
				return nil, err
			}
			if err := h.Svc.TestSendCampaign(ctx, actor, in.ID, string(in.Body.Locale), m); err != nil {
				return nil, err
			}
			return ok(), nil
		})

	huma.Register(api, op("adminScheduleCampaign", nethttp.MethodPost, "/admin/campaigns/{id}/schedule", "Schedule a draft campaign"),
		func(ctx context.Context, in *AdminScheduleCampaignInput) (*AdminCampaignOutput, error) {
			actor, m, err := admin(ctx)
			if err != nil {
				return nil, err
			}
			c, err := h.Svc.ScheduleCampaign(ctx, actor, in.ID, in.Body.ScheduledAt, m)
			if err != nil {
				return nil, err
			}
			return campaignOut(c), nil
		})

	huma.Register(api, op("adminCancelCampaign", nethttp.MethodPost, "/admin/campaigns/{id}/cancel", "Cancel a draft, or send a scheduled campaign back to draft"),
		func(ctx context.Context, in *CampaignIDInput) (*AdminCampaignOutput, error) {
			actor, m, err := admin(ctx)
			if err != nil {
				return nil, err
			}
			c, err := h.Svc.CancelCampaign(ctx, actor, in.ID, m)
			if err != nil {
				return nil, err
			}
			return campaignOut(c), nil
		})
}
