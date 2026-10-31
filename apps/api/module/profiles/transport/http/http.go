// Package http is the REST surface of the profiles module: the member's profile, discovery
// settings, pause, other members' public profiles and Spotify (with its OAuth callback).
package http

import (
	"context"
	"encoding/json"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/middleware"
	"api/module/profiles/biz"
)

const tag = "profiles"

// Handler holds the use cases the operations call.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

type output[T any] struct{ Body T }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func member(ctx context.Context) (string, error) {
	m, found := reqctx.MemberFrom(ctx)
	if !found {
		return "", apperror.Unauthenticated("sign-in required")
	}
	return m.UserID, nil
}

func (h *Handler) op(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Tags: []string{tag}, Summary: summary,
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	h.registerProfile(api)
	h.registerSpotify(api)

	// gen:operations
}

// present lists the top-level keys of a JSON object body, so a partial update can tell an
// omitted field (left alone) from null (cleared).
func present(raw []byte) map[string]bool {
	var m map[string]json.RawMessage
	_ = json.Unmarshal(raw, &m)
	out := make(map[string]bool, len(m))
	for k := range m {
		out[k] = true
	}
	return out
}

func optional[T any](keys map[string]bool, key string, v *T) biz.Optional[T] {
	return biz.Optional[T]{Set: keys[key], Value: v}
}

var (
	get   = nethttp.MethodGet
	post  = nethttp.MethodPost
	put   = nethttp.MethodPut
	patch = nethttp.MethodPatch
	del   = nethttp.MethodDelete
)
