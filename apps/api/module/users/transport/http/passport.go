package http

import (
	"context"

	"api/module/users/biz"
)

// SearchPlacesOutput lists catalog cities (DIS-110).
type SearchPlacesOutput struct {
	Body struct {
		Places []biz.Place `json:"places"`
	}
}

func (h *Handler) searchPlaces(ctx context.Context, in *struct {
	Query string `query:"query" doc:"Free text, accents ignored; shorter than 2 characters returns nothing"`
	First int    `query:"first" default:"10" minimum:"1" maximum:"20"`
}) (*SearchPlacesOutput, error) {
	places, err := h.svc.SearchPlaces(ctx, userID(ctx), in.Query, in.First)
	if err != nil {
		return nil, err
	}
	out := &SearchPlacesOutput{}
	out.Body.Places = places
	return out, nil
}

// PassportOutput is the passport status (DIS-112).
type PassportOutput struct {
	Body struct {
		Passport biz.PassportStatus `json:"passport"`
	}
}

func passport(p biz.PassportStatus, err error) (*PassportOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &PassportOutput{}
	out.Body.Passport = p
	return out, nil
}

func (h *Handler) myPassport(ctx context.Context, _ *struct{}) (*PassportOutput, error) {
	return passport(h.svc.MyPassport(ctx, userID(ctx)))
}

// SetPassportLocationInput is a catalog id, or a point that snaps to the nearest city within 100 km.
type SetPassportLocationInput struct {
	PlaceID *string  `json:"placeId,omitempty" maxLength:"64"`
	Lat     *float64 `json:"lat,omitempty" minimum:"-90" maximum:"90"`
	Lng     *float64 `json:"lng,omitempty" minimum:"-180" maximum:"180"`
}

func (h *Handler) setPassport(ctx context.Context, in *struct{ Body SetPassportLocationInput }) (*PassportOutput, error) {
	b := in.Body
	return passport(h.svc.SetPassportLocation(ctx, userID(ctx), biz.PassportInput{PlaceID: b.PlaceID, Lat: b.Lat, Lng: b.Lng}))
}

func (h *Handler) clearPassport(ctx context.Context, _ *struct{}) (*PassportOutput, error) {
	return passport(h.svc.ClearPassportLocation(ctx, userID(ctx)))
}
