package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// SetPassportLocationInput is a catalog id, or a point that snaps to the nearest city within 100 km.
type SetPassportLocationInput struct {
	PlaceID *string  `json:"placeId,omitempty" maxLength:"64"`
	Lat     *float64 `json:"lat,omitempty" minimum:"-90" maximum:"90"`
	Lng     *float64 `json:"lng,omitempty" minimum:"-180" maximum:"180"`
}

func (h *Handler) registerSetPassportLocation(api huma.API) {
	uc := biz.NewSetPassportLocation(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "setPassportLocation", http.MethodPut, "/me/passport", "Swipe from a catalog city", true),
		func(ctx context.Context, in *struct{ Body SetPassportLocationInput }) (*httpx.Output[PassportOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			s, err := uc.Run(ctx, id, biz.PassportInput{PlaceID: b.PlaceID, Lat: b.Lat, Lng: b.Lng})
			return httpx.Wrap(passportBodyOf(s), err)
		})
}
