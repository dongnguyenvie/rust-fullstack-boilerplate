package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// ConfirmPhoneChangeOutputBody is the new number in E.164.
type ConfirmPhoneChangeOutputBody struct {
	Phone string `json:"phone"`
}

func (h *Handler) registerConfirmPhoneChange(api huma.API) {
	uc := biz.NewConfirmPhoneChange(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "confirmPhoneChange", http.MethodPost, "/me/phone-change/confirm", "Confirm the new phone number", true),
		func(ctx context.Context, in *struct{ Body ConfirmCodeInput }) (*httpx.Output[ConfirmPhoneChangeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			phone, err := uc.Run(ctx, id, in.Body.Code)
			return httpx.Wrap(ConfirmPhoneChangeOutputBody{Phone: phone}, err)
		})
}
