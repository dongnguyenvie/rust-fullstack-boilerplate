package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// ConfirmBirthdayInput is a calendar date.
type ConfirmBirthdayInput struct {
	Birthday string `json:"birthday" format:"date" doc:"YYYY-MM-DD"`
}

func (h *Handler) registerConfirmBirthday(api huma.API) {
	uc := biz.NewConfirmBirthday(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "confirmBirthday", http.MethodPost, "/me/birthday", "Confirm the birthday (once; under 18 deletes the account)", true),
		func(ctx context.Context, in *struct{ Body ConfirmBirthdayInput }) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			m, err := uc.Run(ctx, id, in.Body.Birthday)
			return httpx.Wrap(meBodyOf(m), err)
		})
}
