// Package http is the REST surface of the matches module (matches, likes-you, unmatch, extend),
// one file per operation, and the wire frames of its realtime events (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/matches/biz"
)

const tag = "matches"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group) and documents the realtime events.
func (h *Handler) Register(api huma.API) {
	h.registerMatches(api)
	h.registerUnseenMatches(api)
	h.registerMatch(api)
	h.registerMarkMatchSeen(api)
	h.registerUnmatch(api)
	h.registerExtendMatch(api)
	h.registerLikesYou(api)
	documentRealtime(api, MatchCreatedEvent{}, MatchRemovedEvent{})
	// gen:operations
}
