// Package http is the REST surface of the swipes module (swipe, rewind, sent likes, limits), one
// file per operation (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/swipes/biz"
)

const tag = "swipes"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerSwipe(api)
	h.registerRewind(api)
	h.registerSentLikes(api)
	h.registerSwipeLimits(api)
	// gen:operations
}
