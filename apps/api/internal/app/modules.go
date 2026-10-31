package app

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	"api/module/admin"
	"api/module/appconfig"
	"api/module/auth"
	"api/module/chats"
	"api/module/discovery"
	"api/module/files"
	"api/module/matches"
	"api/module/moderation"
	"api/module/notifications"
	"api/module/photos"
	"api/module/profiles"
	"api/module/realtime"
	"api/module/safety"
	"api/module/subscriptions"
	"api/module/support"
	"api/module/swipes"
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
	sf := safety.New(d, safety.WithMembers(noopSafetyMembers{}), safety.WithMatches(noopSafetyMatches{}), safety.WithConversations(noopConversations{}),
		safety.WithObjects(noopObjects{}), safety.WithSwipes(noopSwipes{}))
	mod := moderation.New(d, moderation.WithAccounts(noopAccounts{}), moderation.WithChats(noopChats{}), moderation.WithObjects(noopObjects{}),
		moderation.WithPhotos(ph.Port()), moderation.WithFlags(sf.Port()), moderation.WithFiles(noopVerificationFiles{}))
	ac := appconfig.New(d)
	au := auth.New(d, auth.Providers{BanList: noopBanList{}, Appeals: noopSanctionAppeals{}, Legal: ac.Legal()})
	passports := &latePassports{}
	sb := subscriptions.New(d, subscriptions.WithPassports(passports))
	us := users.New(d, users.Providers{
		Accounts: au.Accounts(), BanList: noopBanList{}, Photos: noopPhotos{}, Entitlements: sb.Entitlements(),
		AdminIndex: adminUserIndex{paid: sb.PaidUsers()},
	})
	passports.p = us.Passports()
	pr := profiles.New(d, profiles.WithPhotos(ph.Port()), profiles.WithMembers(noopMembers{}), profiles.WithPassports(noopPassports{}),
		profiles.WithBlocks(sf.Port()), profiles.WithEntitlements(sb.Entitlements()))
	mt := matches.New(d, matches.WithProviders(pr.Port(), sf.Port(), sb.Entitlements(), ph.Port()))
	sw := swipes.New(d, swipes.WithMatcher(mt.Matcher()),
		swipes.WithProviders(pr.Port(), sf.Port(), sb.Entitlements(), sb.Balances(), noopSwipeGuard{}))
	ch := chats.New(d, fl.Port(), sf.Port(), pr.Port())
	return []Module{
		admin.New(d, admin.WithMetricSources(us.Metrics(), noopMetricSource{}), admin.WithUserDirectory(us.Directory()),
			admin.WithUserDetailSections(us.DetailSections()...),
			admin.WithMetricSources(sw.MetricSource(), mt.MetricSource()),
			admin.WithUserDetailSections(sw.UserDetailSection(), mt.UserDetailSection()),
			admin.WithMetricSources(ch.Metrics()), admin.WithUserDetailSections(ch.UserDetail()),
			admin.WithMetricSources(sb.MetricSource()), admin.WithUserDetailSections(sb.UserDetailSection())),
		fl,
		ac,
		support.New(d, fl.Port()),
		notifications.New(d, noopPushGate{}),
		// Before the modules that document realtime events on its operation (matches).
		realtime.New(d, ch),
		ph,
		pr,
		au,
		us,
		discovery.New(d, discovery.WithExclusions(sw.Deck(), mt.Deck()),
			discovery.WithProviders(pr.Port(), sb.Entitlements(), sb.Balances(), ph.Port())),
		sw,
		mt,
		ch,
		sf,
		mod,
		sb,
	}
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
