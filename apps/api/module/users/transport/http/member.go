package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// MemberOutputBody is one member of the directory.
type MemberOutputBody struct {
	Member MemberCard `json:"member"`
}

// MemberInput is the path of member.
type MemberInput struct {
	MemberID string `path:"memberId"`
}

func (h *Handler) registerMember(api huma.API) {
	uc := biz.NewMemberCard(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "member", http.MethodGet, "/members/{memberId}", "One member of the directory", true),
		func(ctx context.Context, in *MemberInput) (*httpx.Output[MemberOutputBody], error) {
			viewerID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			row, err := uc.Run(ctx, viewerID, in.MemberID)
			return httpx.Wrap(MemberOutputBody{Member: memberCardOf(row)}, err)
		})
}
