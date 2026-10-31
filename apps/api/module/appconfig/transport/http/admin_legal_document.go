package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/appconfig/biz"
)

func (h *Handler) registerAdminLegalDocument(api huma.API) {
	uc := biz.NewLegalDocument(h.Store)
	huma.Register(api, huma.Operation{
		OperationID: "adminLegalDocument", Method: nethttp.MethodGet, Path: "/admin/legal-documents/{type}",
		Summary: "Current legal document in a locale, as the console edits it (falls back to English)", Tags: []string{"admin-appconfig"},
		Security: middleware.AdminSecurity, Middlewares: h.adminMiddlewares(api),
	}, func(ctx context.Context, in *LegalDocumentInput) (*LegalDocumentOutput, error) {
		d, err := uc.Run(ctx, in.Type, in.Locale)
		if err != nil {
			return nil, err
		}
		out := &LegalDocumentOutput{}
		if d != nil {
			l := toLegal(*d)
			out.Body.Document = &l
		}
		return out, nil
	})
}
