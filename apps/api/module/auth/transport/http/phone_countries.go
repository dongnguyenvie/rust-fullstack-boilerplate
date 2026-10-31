package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/auth/biz"
)

// PhoneCountry is a country the pickers offer; dialCode has no `+`.
type PhoneCountry struct {
	Code     string `json:"code"`
	DialCode string `json:"dialCode"`
}

// PhoneCountriesOutputBody lists the allowed countries (ACC-151).
type PhoneCountriesOutputBody struct {
	Countries []PhoneCountry `json:"countries"`
}

func (h *Handler) registerPhoneCountries(api huma.API) {
	uc := biz.NewPhoneCountries(h.Deps)
	huma.Register(api, op("phoneCountries", http.MethodGet, "/auth/phone-countries", "Countries of the phone pickers"),
		func(context.Context, *struct{}) (*httpx.Output[PhoneCountriesOutputBody], error) {
			out := PhoneCountriesOutputBody{Countries: []PhoneCountry{}}
			for _, c := range uc.Run() {
				out.Countries = append(out.Countries, PhoneCountry{Code: c.Code, DialCode: c.DialCode})
			}
			return httpx.Wrap(out, nil)
		})
}
