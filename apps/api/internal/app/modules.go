package app

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	"api/module/admin"
	"api/module/appconfig"
	"api/module/discovery"
	"api/module/files"
	"api/module/matches"
	"api/module/notifications"
	"api/module/support"
	"api/module/swipes"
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
	mt := matches.New(d, matches.WithProviders(noopProfiles{}, noopBlocks{}, noopEntitlements{}, noopLikePreviews{}))
	sw := swipes.New(d, swipes.WithMatcher(mt.Matcher()),
		swipes.WithProviders(noopProfiles{}, noopBlocks{}, noopEntitlements{}, noopBalances{}, noopSwipeGuard{}))
	dating := admin.WithMetricSources(sw.MetricSource(), mt.MetricSource())
	datingSections := admin.WithUserDetailSections(sw.UserDetailSection(), mt.UserDetailSection())
	return []Module{
		admin.New(d, admin.WithMetricSources(noopMetricSource{}), admin.WithUserDirectory(noopUserDirectory{}), dating, datingSections),
		fl,
		appconfig.New(d),
		support.New(d, fl.Port()),
		notifications.New(d, noopPushGate{}),
		discovery.New(d, discovery.WithExclusions(sw.Deck(), mt.Deck()),
			discovery.WithProviders(noopProfiles{}, noopEntitlements{}, noopBalances{}, noopLikePreviews{})),
		sw,
		mt,
	}
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
