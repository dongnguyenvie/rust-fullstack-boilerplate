// Package http is the REST surface of the photos module: the member's photos and profile video.
package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/middleware"
	"api/module/photos/biz"
)

const tag = "photos"

// Handler holds the use cases the operations call.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

// DeleteMediaOutput is the body of deletePhoto and deleteVideo.
type DeleteMediaOutput struct {
	OK bool `json:"ok"`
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

// op is a member operation of the module.
func (h *Handler) op(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Tags: []string{tag}, Summary: summary,
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	h.registerPhotos(api)
	h.registerVideo(api)

	// gen:operations
}

var (
	get  = nethttp.MethodGet
	post = nethttp.MethodPost
	put  = nethttp.MethodPut
	del  = nethttp.MethodDelete
)
