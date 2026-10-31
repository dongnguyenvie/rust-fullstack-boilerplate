package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/profiles/biz"
)

// UpdateDiscoverySettingsInput is a partial update of PRO-50..53; ranges are checked by the API
// (INVALID_AGE_RANGE, INVALID_DISTANCE).
type UpdateDiscoverySettingsInput struct {
	MaxDistanceKm  *int          `json:"maxDistanceKm,omitempty"`
	AgeMin         *int          `json:"ageMin,omitempty"`
	AgeMax         *int          `json:"ageMax,omitempty"`
	ShowGenders    []enum.Gender `json:"showGenders,omitempty" minItems:"1" maxItems:"3" uniqueItems:"true" enum:"WOMAN,MAN,NONBINARY"`
	WidenWhenEmpty *bool         `json:"widenWhenEmpty,omitempty"`
}

func (h *Handler) registerUpdateDiscoverySettings(api huma.API) {
	uc := biz.NewUpdateDiscoverySettings(h.Store, h.Deps)
	huma.Register(api, h.op(api, "updateDiscoverySettings", http.MethodPatch, "/discovery-settings", "Partial update of the discovery settings (PRO-50..52)"),
		func(ctx context.Context, in *struct{ Body UpdateDiscoverySettingsInput }) (*httpx.Output[DiscoverySettingsOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			v, err := uc.Run(ctx, userID, biz.UpdateDiscoverySettingsInput{
				MaxDistanceKm: b.MaxDistanceKm, AgeMin: b.AgeMin, AgeMax: b.AgeMax, ShowGenders: b.ShowGenders, WidenWhenEmpty: b.WidenWhenEmpty,
			})
			return httpx.Wrap(discoverySettingsOutputOf(v), err)
		})
}
