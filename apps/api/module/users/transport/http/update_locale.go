package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/users/biz"
)

// UpdateLocaleInput is the UI and email language.
type UpdateLocaleInput struct {
	Locale enum.Locale `json:"locale" enum:"en,vi"`
}

func (h *Handler) registerUpdateLocale(api huma.API) {
	uc := biz.NewUpdateLocale(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "updateLocale", http.MethodPut, "/me/locale", "Set the language", true),
		func(ctx context.Context, in *struct{ Body UpdateLocaleInput }) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			m, err := uc.Run(ctx, id, in.Body.Locale)
			return httpx.Wrap(meBodyOf(m), err)
		})
}
