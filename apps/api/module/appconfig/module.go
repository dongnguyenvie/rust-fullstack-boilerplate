// Package appconfig is the force / soft update, maintenance mode and the versioned legal documents
// (APP-7..28, ACC-25..27). It needs no other module, so its constructor is New(d).
package appconfig

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/cache"
	"api/component/queue"
	"api/internal/platform"
	"api/module/appconfig/biz"
	"api/module/appconfig/model"
	"api/module/appconfig/port"
	"api/module/appconfig/storage"
	confighttp "api/module/appconfig/transport/http"
)

// Module is the appconfig module.
type Module struct {
	store   *storage.Store
	deps    biz.Deps
	handler *confighttp.Handler
}

// New builds the module.
func New(d platform.Deps) *Module {
	st := storage.New(d.DB)
	deps := biz.Deps{
		Clock:    d.Clock,
		Audit:    d.Audit,
		Snapshot: cache.NewTyped[model.Snapshot](d.Cache, "app-config:"),
		Versions: cache.NewTyped[[]biz.Version](d.Cache, "legal:"),
	}
	return &Module{store: st, deps: deps, handler: &confighttp.Handler{Store: st, Deps: deps, Guards: d.Guards}}
}

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs has none.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}

// Gate is the maintenance and upgrade check to install on the /v1 group (APP-25, APP-26).
func (m *Module) Gate(api huma.API) func(huma.Context, func(huma.Context)) {
	return m.handler.Gate(api)
}

// Legal is the legal document versions for other modules.
func (m *Module) Legal() port.Legal {
	return port.NewAdapter(biz.NewConsentVersions(m.store, m.deps))
}
