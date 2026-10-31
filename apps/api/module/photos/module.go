// Package photos is the member's profile photos and video (PRO-20..27, PRO-150..154): uploads
// through files, slots and order, moderation status, the blurred likes-you copies (MAT-27) and the
// screening hand-off to moderation (MOD-3, MOD-71) (plan BP-3.1).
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
	// Members reports a member past onboarding (users).
	Members biz.Members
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
			Clock: d.Clock, Log: d.Log, Events: d.Events, Signer: d.Uploads, Images: d.Images,
			CDNURL: d.Config.S3.PhotoCDNURL,
			Files:  p.Files, Members: p.Members, Objects: p.Objects,
		},
	}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter { return port.New(m.store, m.deps) }

// Register adds the operations under /v1/photos and /v1/profile-video.
func (m *Module) Register(api huma.API) {
	(&photoshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs registers nothing: screening and the purge of rejected media are moderation's lane.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
