package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/module/users/biz"
)

// MemberDirectoryInput is the input of members: first / after (ACC-191) and an optional name filter.
type MemberDirectoryInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"20" doc:"Page size"`
	After string `query:"after" doc:"endCursor of the previous page"`
	Query string `query:"query" maxLength:"100" doc:"Keeps the members whose first name contains it"`
}

// MemberDirectoryResponse is the response body of members: a page (ENG-61).
type MemberDirectoryResponse struct {
	Data     []MemberCard    `json:"data"`
	PageInfo paging.PageInfo `json:"pageInfo"`
}

// memberDirectoryResponseOf maps the use case's page to the wire (ENG-352).
func memberDirectoryResponseOf(p paging.Page[biz.MemberDirectoryRow]) MemberDirectoryResponse {
	out := MemberDirectoryResponse{Data: make([]MemberCard, len(p.Data)), PageInfo: p.PageInfo}
	for i, r := range p.Data {
		out.Data[i] = memberCardOf(r)
	}
	return out
}

func (h *Handler) registerMemberDirectory(api huma.API) {
	uc := biz.NewMemberDirectory(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "members", http.MethodGet, "/members", "Member directory", true),
		func(ctx context.Context, in *MemberDirectoryInput) (*httpx.Output[MemberDirectoryResponse], error) {
			viewerID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			res, err := uc.Run(ctx, biz.MemberDirectoryInput{
				ViewerID: viewerID, Query: in.Query, Page: paging.Input{First: min(in.First, 50), After: in.After},
			})
			return httpx.Wrap(memberDirectoryResponseOf(res), err)
		})
}
