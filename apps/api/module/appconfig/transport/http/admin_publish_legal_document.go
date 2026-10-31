package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/middleware"
	"api/module/appconfig/biz"
)

// AdminPublishLegalDocumentInput is the input of adminPublishLegalDocument.
type AdminPublishLegalDocumentInput struct {
	Body struct {
		Type    enum.LegalDocumentType `json:"type" enum:"TERMS,PRIVACY,COMMUNITY_GUIDELINES"`
		Locale  enum.Locale            `json:"locale" enum:"en,vi"`
		Version string                 `json:"version" pattern:"^[A-Za-z0-9._-]{1,32}$" example:"2026-11-01"`
		Content string                 `json:"content" minLength:"1" maxLength:"200000"`
	}
}

// AdminPublishLegalDocumentOutput is the output of adminPublishLegalDocument.
type AdminPublishLegalDocumentOutput struct {
	Body struct {
		Document LegalDocument `json:"document"`
	}
}

func (h *Handler) registerAdminPublishLegalDocument(api huma.API) {
	uc := biz.NewPublishLegal(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminPublishLegalDocument", Method: nethttp.MethodPost, Path: "/admin/legal-documents",
		Summary: "Publish a legal document version", Tags: []string{"admin-appconfig"}, Security: middleware.AdminSecurity,
		Middlewares: h.adminMiddlewares(api), DefaultStatus: nethttp.StatusCreated,
	}, func(ctx context.Context, in *AdminPublishLegalDocumentInput) (*AdminPublishLegalDocumentOutput, error) {
		actor, meta, err := adminMeta(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		d, err := uc.Run(ctx, actor, biz.PublishInput{Type: b.Type, Locale: b.Locale, Version: b.Version, Content: b.Content}, meta)
		if err != nil {
			return nil, err
		}
		out := &AdminPublishLegalDocumentOutput{}
		out.Body.Document = toLegal(d)
		return out, nil
	})
}
