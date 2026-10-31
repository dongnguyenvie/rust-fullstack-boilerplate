package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// UpdateLocationInput is the device position; timeZone is its IANA zone (PRO-12).
type UpdateLocationInput struct {
	Lat      float64 `json:"lat"`
	Lng      float64 `json:"lng"`
	TimeZone string  `json:"timeZone,omitempty" maxLength:"64"`
}

func (h *Handler) registerUpdateLocation(api huma.API) {
	uc := biz.NewUpdateLocation(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "updateLocation", http.MethodPut, "/me/location", "Store the device location", true),
		func(ctx context.Context, in *struct{ Body UpdateLocationInput }) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			m, err := uc.Run(ctx, id, biz.LocationInput{Lat: b.Lat, Lng: b.Lng, TimeZone: b.TimeZone})
			return httpx.Wrap(meBodyOf(m), err)
		})
}
