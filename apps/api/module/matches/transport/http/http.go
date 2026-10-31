// Package http is the REST surface of the matches module (matches, likes-you, unmatch, extend)
// and the documentation of its realtime events.
package http

import (
	"context"
	"net/http"
	"reflect"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/paging"
	"api/common/reqctx"
	"api/middleware"
	"api/module/matches/biz"
)

const tag = "matches"

// Handler holds the use cases the operations call.
type Handler struct {
	Matches  *biz.Matches
	Reader   *biz.Reader
	LikesYou *biz.LikesYou
	Guards   *middleware.Guards
}

type output[T any] struct{ Body T }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func member(ctx context.Context) (string, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return "", apperror.Unauthenticated("member sign-in required")
	}
	return m.UserID, nil
}

// MatchesOK is the body of a command that returns nothing.
type MatchesOK struct {
	OK bool `json:"ok"`
}

// MatchBody is the body of match and extendMatch.
type MatchBody struct {
	Match biz.MatchModel `json:"match"`
}

// UnseenMatches is the body of unseenMatches.
type UnseenMatches struct {
	Matches []biz.MatchModel `json:"matches"`
}

type listInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"30" doc:"Page size (MAT-22)"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

type likesInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"20" doc:"Page size (MAT-28)"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

type matchPath struct {
	ID string `path:"id" format:"uuid"`
}

// Realtime events, documented on GET /v1/realtime.

// MatchCreatedEvent is the realtime frame match.created (the matchCreated subscription).
type MatchCreatedEvent struct {
	Type string                   `json:"type" enum:"match.created"`
	Data biz.MatchCreatedRealtime `json:"data"`
}

// MatchRemovedEvent is the realtime frame match.removed (the matchRemoved subscription).
type MatchRemovedEvent struct {
	Type string                   `json:"type" enum:"match.removed"`
	Data biz.MatchRemovedRealtime `json:"data"`
}

// Register adds the operations to api (the /v1 group) and documents the realtime events.
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}
	op := func(id, method, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
			Security: middleware.MemberSecurity, Middlewares: auth,
		}
	}

	huma.Register(api, op("matches", http.MethodGet, "/matches", "Active matches, newest first (MAT-20..24)"),
		func(ctx context.Context, in *listInput) (*output[paging.Page[biz.MatchModel]], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.Reader.List(ctx, id, in.First, in.After))
		})

	huma.Register(api, op("unseenMatches", http.MethodGet, "/matches/unseen",
		"Matches the viewer has not seen, newest first, for the replay on app open (MAT-12)"),
		func(ctx context.Context, _ *struct{}) (*output[UnseenMatches], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			list, err := h.Reader.Unseen(ctx, id)
			return wrap(UnseenMatches{Matches: list}, err)
		})

	huma.Register(api, op("match", http.MethodGet, "/matches/{id}", "The \"It's a match\" screen for one match (MAT-10, MAT-13)"),
		func(ctx context.Context, in *matchPath) (*output[MatchBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			m, err := h.Reader.Match(ctx, id, in.ID)
			return wrap(MatchBody{Match: m}, err)
		})

	huma.Register(api, op("markMatchSeen", http.MethodPost, "/matches/{id}/seen",
		"The viewer saw the match screen or the list row; idempotent (MAT-12)"),
		func(ctx context.Context, in *matchPath) (*output[MatchesOK], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(MatchesOK{OK: true}, h.Reader.MarkSeen(ctx, id, in.ID))
		})

	huma.Register(api, op("unmatch", http.MethodPost, "/matches/{id}/unmatch", "Silent unmatch (MAT-30)"),
		func(ctx context.Context, in *matchPath) (*output[MatchesOK], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(MatchesOK{OK: true}, h.Matches.Unmatch(ctx, id, in.ID))
		})

	huma.Register(api, op("extendMatch", http.MethodPost, "/matches/{id}/extend",
		"+24 h on a match without messages, once per match (MAT-64)"),
		func(ctx context.Context, in *matchPath) (*output[MatchBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			m, err := h.Matches.Extend(ctx, id, in.ID)
			return wrap(MatchBody{Match: m}, err)
		})

	huma.Register(api, op("likesYou", http.MethodGet, "/likes-you",
		"Count and blurred tiles, or full profiles with LIKES_YOU (MAT-25..28)"),
		func(ctx context.Context, in *likesInput) (*output[biz.LikesYouPage], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.LikesYou.Page(ctx, id, in.First, in.After))
		})

	documentRealtime(api, MatchCreatedEvent{}, MatchRemovedEvent{})

	// gen:operations
}

// documentRealtime adds the event schemas to the oneOf of GET /v1/realtime's 101 response.
func documentRealtime(api huma.API, events ...any) {
	doc := api.OpenAPI()
	item := doc.Paths["/v1/realtime"]
	if item == nil || item.Get == nil {
		return
	}
	resp := item.Get.Responses["101"]
	if resp == nil {
		return
	}
	if resp.Content == nil {
		resp.Content = map[string]*huma.MediaType{}
	}
	media := resp.Content["application/json"]
	if media == nil {
		media = &huma.MediaType{Schema: &huma.Schema{}}
		resp.Content["application/json"] = media
	}
	for _, e := range events {
		media.Schema.OneOf = append(media.Schema.OneOf, doc.Components.Schemas.Schema(reflect.TypeOf(e), true, ""))
	}
}
