package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/users/biz"
)

// RequestPhoneChangeInput is the new number; country is used when it has no `+`.
type RequestPhoneChangeInput struct {
	NewPhone string       `json:"newPhone" maxLength:"32"`
	Country  string       `json:"country,omitempty" minLength:"2" maxLength:"2"`
	Locale   *enum.Locale `json:"locale,omitempty" enum:"en,vi"`
}

func (h *Handler) registerRequestPhoneChange(api huma.API) {
	uc := biz.NewRequestPhoneChange(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "requestPhoneChange", http.MethodPost, "/me/phone-change", "Send a code to a new phone number", true),
		func(ctx context.Context, in *struct{ Body RequestPhoneChangeInput }) (*httpx.Output[ContactChangeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			r, err := uc.Run(ctx, id, b.NewPhone, b.Country, b.Locale, clientMeta(ctx).IP)
			return httpx.Wrap(contactChangeBodyOf(r), err)
		})
}
