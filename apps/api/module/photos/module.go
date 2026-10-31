// Package photos is the member's profile photos and video (PRO-20..27, PRO-150..154): uploads
// through files, slots and order, moderation status, the blurred likes-you copies (MAT-27) and the
// screening hand-off to moderation (MOD-3, MOD-71) (plan HF-3.1).
package photos

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/module/photos/biz"
	"api/module/photos/port"
	"api/module/photos/storage"
	photoshttp "api/module/photos/transport/http"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithFiles sets the files module (presign, confirm, attach, release).
func WithFiles(f biz.Files) Option { return func(d *biz.Deps) { d.Files = f } }

// WithMembers sets the users module's onboarding check.
func WithMembers(m biz.Members) Option { return func(d *biz.Deps) { d.Members = m } }

// WithObjects sets whole-object reads and writes of the bucket.
func WithObjects(o biz.Objects) Option { return func(d *biz.Deps) { d.Objects = o } }

// Module is the photos module.
type Module struct {
	handler *photoshttp.Handler
	port    *port.Adapter
}

// New builds the module.
func New(d platform.Deps, opts ...Option) *Module {
	bd := biz.Deps{
		Store: storage.New(d.DB), Signer: d.Uploads, Images: d.Images, Events: d.Events,
		Clock: d.Clock, Log: d.Log, CDNURL: d.Config.S3.PhotoCDNURL,
	}
	for _, opt := range opts {
		opt(&bd)
	}
	svc := biz.New(bd)
	return &Module{handler: &photoshttp.Handler{Svc: svc, Guards: d.Guards}, port: port.New(svc)}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter { return m.port }

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs registers nothing: screening and the purge of rejected media are moderation's lane.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
