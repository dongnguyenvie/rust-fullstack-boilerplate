package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/appconfig/biz"
)

// LegalDocumentInput is the input of legalDocument and adminLegalDocument.
type LegalDocumentInput struct {
	Type   enum.LegalDocumentType `path:"type" enum:"TERMS,PRIVACY,COMMUNITY_GUIDELINES"`
	Locale enum.Locale            `query:"locale" enum:"en,vi" default:"en"`
}

// LegalDocumentOutput is the output of legalDocument and adminLegalDocument.
type LegalDocumentOutput struct {
	Body struct {
		Document *LegalDocument `json:"document"`
	}
}

func (h *Handler) registerLegalDocument(api huma.API) {
	uc := biz.NewLegalDocument(h.Store)
	huma.Register(api, huma.Operation{
		OperationID: "legalDocument", Method: nethttp.MethodGet, Path: "/legal-documents/{type}",
		Summary: "Current legal document (public; falls back to English)", Tags: []string{"appconfig"},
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
