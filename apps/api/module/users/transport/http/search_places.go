package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// SearchPlacesOutputBody lists catalog cities (DIS-110).
type SearchPlacesOutputBody struct {
	Places []Place `json:"places"`
}

func (h *Handler) registerSearchPlaces(api huma.API) {
	uc := biz.NewSearchPlaces(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "searchPlaces", http.MethodGet, "/places", "Catalog cities for passport", true),
		func(ctx context.Context, in *struct {
			Query string `query:"query" doc:"Free text, accents ignored; shorter than 2 characters returns nothing"`
			First int    `query:"first" default:"10" minimum:"1" maximum:"20"`
		}) (*httpx.Output[SearchPlacesOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			places, err := uc.Run(ctx, id, in.Query, in.First)
			return httpx.Wrap(SearchPlacesOutputBody{Places: placesOf(places)}, err)
		})
}
