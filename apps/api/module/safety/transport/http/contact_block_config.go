package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/safety/biz"
)

// ContactBlockConfig is SAF-49.
type ContactBlockConfig struct {
	Pepper        string `json:"pepper"`
	PepperVersion string `json:"pepperVersion"`
	MaxHashes     int    `json:"maxHashes"`
}

func (h *Handler) registerContactBlockConfig(api huma.API) {
	uc := biz.NewGetContactBlockConfig(h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "contactBlockConfig", Method: http.MethodGet, Path: "/safety/contact-blocks/config",
		Summary: "The pepper and its version (SAF-49)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[ContactBlockConfig], error) {
		if _, err := httpx.MemberID(ctx); err != nil {
			return nil, err
		}
		c := uc.Run()
		return httpx.Wrap(ContactBlockConfig{Pepper: c.Pepper, PepperVersion: c.PepperVersion, MaxHashes: c.MaxHashes}, nil)
	})
}
