// Package http is the REST surface of the photos module (the member's photos and profile video),
// one file per operation (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/photos/biz"
)

const tag = "photos"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerMyPhotos(api)
	h.registerCreatePhotoUpload(api)
	h.registerConfirmPhotoUpload(api)
	h.registerReorderPhotos(api)
	h.registerDeletePhoto(api)
	h.registerMyVideo(api)
	h.registerCreateVideoUpload(api)
	h.registerConfirmVideoUpload(api)
	h.registerDeleteVideo(api)
	// gen:operations
}
