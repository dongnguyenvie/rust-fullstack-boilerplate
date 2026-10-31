// Package appconfig is the force / soft update, maintenance mode and the versioned legal documents.
package appconfig

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/module/appconfig/biz"
	"api/module/appconfig/port"
	"api/module/appconfig/storage"
	confighttp "api/module/appconfig/transport/http"
)

// Module is the appconfig module.
type Module struct {
	svc     *biz.Service
	handler *confighttp.Handler
}

// New builds the module.
func New(d platform.Deps) *Module {
	svc := biz.New(storage.New(d.DB), d.Cache, d.Audit, d.Clock)
	return &Module{svc: svc, handler: &confighttp.Handler{Svc: svc, Guards: d.Guards}}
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
func (m *Module) Legal() port.Legal { return legal{svc: m.svc} }

type legal struct{ svc *biz.Service }

func (l legal) ConsentVersions(ctx context.Context) (string, string, error) {
	v, err := l.svc.ConsentVersions(ctx)
	return v.Terms, v.Privacy, err
}
