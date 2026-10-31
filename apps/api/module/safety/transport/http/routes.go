// Package http is the REST surface of the safety module: block, report, past contacts and contact
// blocking, one file per operation (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/safety/biz"
)

const tag = "safety"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerBlockUser(api)
	h.registerReportUser(api)
	h.registerReportableContacts(api)
	h.registerContactBlockConfig(api)
	h.registerContactBlocks(api)
	h.registerSyncContactBlocks(api)
	h.registerRemoveAllContactBlocks(api)
	// gen:operations
}
