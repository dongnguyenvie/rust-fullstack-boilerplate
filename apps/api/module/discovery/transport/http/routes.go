// Package http is the REST surface of the discovery module (the deck, Explore decks, Top Picks,
// the own-card preview and Boosts), one file per operation (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/discovery/biz"
)

const tag = "discovery"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerDiscoveryDeck(api)
	h.registerExploreDeck(api)
	h.registerTopPicks(api)
	h.registerMyCardPreview(api)
	h.registerMyBoost(api)
	h.registerActivateBoost(api)
	h.registerDismissBoostSummary(api)
	// gen:operations
}

// memberOperation is a signed-in member's operation of this module.
func (h *Handler) memberOperation(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}
