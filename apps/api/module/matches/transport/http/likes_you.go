package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/middleware"
	"api/module/matches/biz"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
)

type likesYouInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"20" doc:"Page size (MAT-28)"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

// LikesYouProfile is one liker, with LIKES_YOU.
type LikesYouProfile struct {
	Profile     profilesport.PublicProfile `json:"profile"`
	IsSuperLike bool                       `json:"isSuperLike"`
	LikedAt     time.Time                  `json:"likedAt"`
}

// LikesYouPage is MAT-25..28.
type LikesYouPage struct {
	Count    int                      `json:"count" doc:"Exact count; the client shows 99+ above 99 (MAT-26)"`
	Previews []photosport.LikePreview `json:"previews" doc:"Up to 10 blurred tiles, or empty for the entitled view"`
	Profiles []LikesYouProfile        `json:"profiles" doc:"Only with the LIKES_YOU entitlement; empty otherwise"`
	PageInfo paging.PageInfo          `json:"pageInfo" doc:"Pages profiles; no next page without the entitlement"`
	Unlocked bool                     `json:"unlocked" doc:"Whether profiles carries real data"`
}

func likesYouPageOf(v biz.LikesYouView) LikesYouPage {
	out := LikesYouPage{
		Count: v.Count, Previews: v.Previews, Profiles: make([]LikesYouProfile, len(v.Profiles)),
		PageInfo: v.PageInfo, Unlocked: v.Unlocked,
	}
	if out.Previews == nil {
		out.Previews = []photosport.LikePreview{}
	}
	for i, p := range v.Profiles {
		out.Profiles[i] = LikesYouProfile{Profile: p.Profile, IsSuperLike: p.IsSuperLike, LikedAt: p.LikedAt}
	}
	return out
}

func (h *Handler) registerLikesYou(api huma.API) {
	uc := biz.NewLikesYou(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "likesYou", Method: http.MethodGet, Path: "/likes-you",
		Summary: "Count and blurred tiles, or full profiles with LIKES_YOU (MAT-25..28)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *likesYouInput) (*httpx.Output[LikesYouPage], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, id, in.First, in.After)
		return httpx.Wrap(likesYouPageOf(v), err)
	})
}
