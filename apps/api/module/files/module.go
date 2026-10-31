// Package files is the upload flow of every feature that takes a file: presign, confirm, attach
// and release, and the orphan cleanup.
package files

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/files/biz"
	"api/module/files/model"
	"api/module/files/port"
	"api/module/files/storage"
	fileshttp "api/module/files/transport/http"
)

// Module is the files module; it needs no other module's providers.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Uploads: d.Uploads,
			PublicURL: d.Config.S3.PublicURL,
			KeyPrefix: d.Config.S3.KeyPrefix,
			TTL:       time.Duration(d.Config.S3.PresignTTLS) * time.Second,
		},
	}
}

// Register adds the operations under /v1/files.
func (m *Module) Register(api huma.API) {
	(&fileshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the hourly orphan cleanup.
func (m *Module) Jobs(r queue.Registry) {
	cleanup := biz.NewCleanupOrphans(m.store, m.deps)
	r.Register(model.JobCleanupOrphans, func(ctx context.Context, _ queue.Job) error {
		_, err := cleanup.Run(ctx)
		return err
	})
	if err := r.Schedule(model.ScheduleCleanupOrphans, model.CronCleanupOrphans, model.JobCleanupOrphans, nil); err != nil {
		m.deps.Log.Error("schedule files cleanup", "err", err)
	}
	// gen:jobs
}

// Port is the files module for other modules.
func (m *Module) Port() port.Files {
	return port.New(
		biz.NewCreatePresignedUpload(m.store, m.deps), biz.NewConfirmUpload(m.store, m.deps),
		biz.NewGetFile(m.store, m.deps), biz.NewAttach(m.store, m.deps), biz.NewRelease(m.store, m.deps),
		biz.NewReadURL(m.store, m.deps),
	)
}
