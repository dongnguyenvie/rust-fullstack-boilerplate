package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/profiles/biz"
	"api/module/profiles/port"
)

// ProfileOutput is the body of profile.
type ProfileOutput struct {
	Profile port.PublicProfile `json:"profile"`
}

type profilePath struct {
	UserID string `path:"userId" format:"uuid"`
}

func (h *Handler) registerProfile(api huma.API) {
	uc := biz.NewPublicProfile(h.Store, h.Deps)
	huma.Register(api, h.op(api, "profile", http.MethodGet, "/profiles/{userId}", "Another member's public profile; NOT_FOUND when inactive or a blocked pair (P2.1, P3.4)"),
		func(ctx context.Context, in *profilePath) (*httpx.Output[ProfileOutput], error) {
			viewerID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			p, err := uc.Run(ctx, viewerID, in.UserID)
			return httpx.Wrap(ProfileOutput{Profile: port.PublicProfileOf(p)}, err)
		})
}
