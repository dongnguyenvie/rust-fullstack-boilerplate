package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/middleware"
	profilesport "api/module/profiles/port"
	"api/module/swipes/biz"
)

type sentLikesInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"20" doc:"Page size"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

// SentLike is SUB-40: one like the Platinum member sent in the last 7 days.
type SentLike struct {
	Profile     profilesport.PublicProfile `json:"profile"`
	IsSuperLike bool                       `json:"isSuperLike"`
	LikedAt     time.Time                  `json:"likedAt"`
}

func sentLikesPageOf(p paging.Page[biz.SentLikeView]) paging.Page[SentLike] {
	out := paging.Page[SentLike]{Data: make([]SentLike, len(p.Data)), PageInfo: p.PageInfo}
	for i, v := range p.Data {
		out.Data[i] = SentLike{Profile: v.Profile, IsSuperLike: v.IsSuperLike, LikedAt: v.LikedAt}
	}
	return out
}

func (h *Handler) registerSentLikes(api huma.API) {
	uc := biz.NewSentLikes(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "sentLikes", Method: http.MethodGet, Path: "/swipes/sent-likes",
		Summary: "Likes sent in the last 7 days without a match yet (SUB-40, SENT_LIKES)",
		Tags:    []string{tag}, Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *sentLikesInput) (*httpx.Output[paging.Page[SentLike]], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, id, in.First, in.After)
		return httpx.Wrap(sentLikesPageOf(v), err)
	})
}
