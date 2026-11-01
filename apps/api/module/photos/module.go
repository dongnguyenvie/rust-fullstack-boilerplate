// Package photos is the member's photo gallery (PHO-1..12): uploads through files, list, delete,
// reorder, another member's gallery and the first-photo read of other modules.
package photos

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/photos/biz"
	"api/module/photos/port"
	"api/module/photos/storage"
	photoshttp "api/module/photos/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Files presigns, confirms, attaches and releases uploads (files).
	Files biz.Files
	// Members reports a member whose gallery others may read (users).
	Members biz.Members
	// Blocks answers whether two members blocked each other (safety).
	Blocks biz.BlockChecker
	// Objects reads and writes whole objects of the bucket (the upload provider).
	Objects biz.Objects
}

// Module is the photos module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Signer: d.Uploads, Images: d.Images,
			CDNURL: d.Config.S3.PhotoCDNURL,
			Files:  p.Files, Members: p.Members, Blocks: p.Blocks, Objects: p.Objects,
		},
	}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter { return port.New(m.store, m.deps) }

// Register adds the operations under /v1/photos and /v1/members/{memberId}/photos.
func (m *Module) Register(api huma.API) {
	(&photoshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs registers nothing.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
