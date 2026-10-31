package http

import (
	"context"
	nethttp "net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/appconfig/biz"
)

// Version is the current version of one legal document type.
type Version struct {
	Type        enum.LegalDocumentType `json:"type"`
	Version     *string                `json:"version"`
	PublishedAt *time.Time             `json:"publishedAt"`
}

func versionOf(v biz.Version) Version {
	return Version{Type: v.Type, Version: v.Version, PublishedAt: v.PublishedAt}
}

// LegalDocumentVersionsOutput is the output of legalDocumentVersions.
type LegalDocumentVersionsOutput struct {
	Body struct {
		Versions []Version `json:"versions"`
	}
}

func (h *Handler) registerLegalDocumentVersions(api huma.API) {
	uc := biz.NewLegalVersions(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "legalDocumentVersions", Method: nethttp.MethodGet, Path: "/legal-documents",
		Summary: "Current version of each legal document (public)", Tags: []string{"appconfig"},
	}, func(ctx context.Context, _ *struct{}) (*LegalDocumentVersionsOutput, error) {
		vs, err := uc.Run(ctx)
		if err != nil {
			return nil, err
		}
		out := &LegalDocumentVersionsOutput{}
		out.Body.Versions = make([]Version, 0, len(vs))
		for _, v := range vs {
			out.Body.Versions = append(out.Body.Versions, versionOf(v))
		}
		return out, nil
	})
}
