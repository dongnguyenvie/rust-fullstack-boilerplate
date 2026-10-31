package app

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	"api/module/admin"
	"api/module/appconfig"
	"api/module/auth"
	"api/module/files"
	"api/module/notifications"
	"api/module/photos"
	"api/module/profiles"
	"api/module/support"
	"api/module/users"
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
	fl := files.New(d)
	ph := photos.New(d, photos.WithFiles(noopPhotoFiles{}), photos.WithMembers(noopOnboarding{}), photos.WithObjects(noopObjects{}))
	ac := appconfig.New(d)
	au := auth.New(d, auth.Providers{BanList: noopBanList{}, Appeals: noopSanctionAppeals{}, Legal: ac.Legal()})
	us := users.New(d, users.Providers{
		Accounts: au.Accounts(), BanList: noopBanList{}, Photos: noopPhotos{}, Entitlements: noopEntitlements{},
		AdminIndex: noopAdminUserIndex{},
	})
	return []Module{
		admin.New(d, admin.WithMetricSources(us.Metrics(), noopMetricSource{}), admin.WithUserDirectory(us.Directory()),
			admin.WithUserDetailSections(us.DetailSections()...)),
		fl,
		ac,
		support.New(d, fl.Port()),
		notifications.New(d, noopPushGate{}),
		ph,
		profiles.New(d, profiles.WithPhotos(ph.Port()), profiles.WithMembers(noopMembers{}), profiles.WithPassports(noopPassports{}),
			profiles.WithBlocks(noopBlocks{}), profiles.WithEntitlements(noopEntitlements{})),
		au,
		us,
	}
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
