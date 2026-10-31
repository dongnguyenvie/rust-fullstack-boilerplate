package app

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	"api/module/admin"
	"api/module/appconfig"
	"api/module/chats"
	"api/module/files"
	"api/module/notifications"
	"api/module/realtime"
	"api/module/support"
)

// Module is what internal/app needs from module/<name>.
type Module interface {
	// Register adds the module's operations to the /v1 group.
	Register(api huma.API)
	// Jobs binds the module's job handlers and schedules.
	Jobs(r queue.Registry)
}

// GinModule is implemented by a module that also has plain Gin routes (webhooks with a raw body,
// redirects); they are mounted under /v1 too.
type GinModule interface {
	RegisterGin(r gin.IRouter)
}

// modules is the one list of modules. Each module phase appends one line, e.g.
//
//	auth.New(d),
func modules(d platform.Deps) []Module {
	_ = d
	fl := files.New(d)
	ch := chats.New(d, fl.Port(), noopBlocks{}, noopProfiles{})
	return []Module{
		admin.New(d, admin.WithMetricSources(noopMetricSource{}), admin.WithUserDirectory(noopUserDirectory{}),
			admin.WithMetricSources(ch.Metrics()), admin.WithUserDetailSections(ch.UserDetail())),
		fl,
		appconfig.New(d),
		support.New(d, fl.Port()),
		notifications.New(d, noopPushGate{}),
		ch,
		realtime.New(d, ch, noopMatchEvents{}),
	}
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
