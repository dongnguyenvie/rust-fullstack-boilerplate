package app

import (
	"slices"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	"api/module/admin"
	adminport "api/module/admin/port"
	"api/module/appconfig"
	"api/module/auth"
	"api/module/chats"
	"api/module/files"
	"api/module/moderation"
	"api/module/notifications"
	"api/module/photos"
	"api/module/realtime"
	realtimeport "api/module/realtime/port"
	"api/module/safety"
	"api/module/subscriptions"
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

// modules builds every module and returns the one list of them (ENG-571). Providers are built
// before their consumers, each New(d, provide("x", x.Providers{…})) with named fields; where two
// modules need each other the one built first takes a <consumer>Late holder of
// adapters_<consumer>.go, and the line after the provider is built fills it (the field comment
// names the cycle). pnpm gen api:module appends a new module to the returned list.
func modules(d platform.Deps) []Module {
	fl := files.New(d)
	ac := appconfig.New(d)

	auLate := &authLate{}
	au := auth.New(d, provide("auth", auth.Providers{
		Members: authMembers{auLate}, BanList: authBans{auLate}, Appeals: authAppeals{auLate}, Legal: ac.Legal(),
	}))

	sbLate := &subscriptionsLate{}
	sbUsers := subscriptionsUsers{sbLate}
	sb := subscriptions.New(d, provide("subscriptions", subscriptions.Providers{
		Passports: sbUsers, Accounts: sbUsers, DemoMembers: sbUsers, Devices: au.SubscriptionsReads(),
	}))

	phLate := &photosLate{}
	ph := photos.New(d, provide("photos", photos.Providers{
		Files: photosFiles{fl.Port()}, Members: photosMembers{phLate}, Blocks: photosBlocks{phLate}, Objects: photosObjects{d.Uploads},
	}))

	usLate := &usersLate{}
	exports := &usersExports{photos: ph, subscriptions: sb}
	us := users.New(d, provide("users", users.Providers{
		Accounts: au.Accounts(), Identities: au.UsersReads(), BanList: usersBans{usLate}, Photos: ph.Port(),
		Entitlements: sb.Entitlements(), AdminIndex: usersAdminIndex{paid: sb.UsersReads(), late: usLate}, Exports: exports,
	}))
	auLate.users = us.AuthReads()
	sbLate.reads, sbLate.passports = us.SubscriptionsReads(), us.Passports()
	phLate.users = us.Members()

	sp := support.New(d, provide("support", support.Providers{Files: fl.Port(), Members: us.SupportReads()}))

	sfLate := &safetyLate{}
	sfMembers := safetyMembers{members: us.Members(), reads: us.SafetyReads(), photos: ph.Port(), late: sfLate}
	sf := safety.New(d, provide("safety", safety.Providers{
		Members: sfMembers, MatchEnder: safetyNoMatches{}, EndedMatches: safetyNoMatches{}, Snapshots: sfMembers, Cards: sfMembers,
		IdentitySource: sfMembers, Conversations: safetyConversations{sfLate}, Objects: safetyObjects{d.Uploads}, Swipes: safetyNoSwipes{},
	}))
	exports.safety = sf

	ch := chats.New(d, provide("chats", chats.Providers{
		Files: fl.Port(), Blocks: sf.Port(), Profiles: chatsNoProfiles{}, ProfileDetails: chatsNoProfiles{},
		Members: us.ChatsReads(), Matches: chatsNoMatches{},
	}))
	sfLate.chats, exports.chats = ch.SafetyReads(), ch
	phLate.blocks = sf.Port()

	mdLate := &moderationLate{}
	mdPhotos, mdSafety := photosNoModeration{}, sf.ModerationReads()
	mod := moderation.New(d, provide("moderation", moderation.Providers{
		Accounts:      moderationAccounts{members: us.Members(), sessions: au.Accounts()},
		ProfileFields: moderationNoProfiles{}, Badges: moderationNoProfiles{}, Flags: sf.Port(), ChatPhotos: ch.Port(),
		Reports: mdSafety, UserFlags: mdSafety, Staff: moderationStaff{mdLate}, DemoMembers: us.MatchesReads(),
		Originals: mdPhotos, Removals: mdPhotos, PhotoRows: mdPhotos, MediaStatus: mdPhotos, PendingMedia: mdPhotos,
		ApprovedMedia: mdPhotos, Photos: mdPhotos, Files: moderationFiles{fl.Port()},
	}))
	auLate.moderation = mod.Port()
	usLate.moderation, usLate.moderationReads = mod.Port(), mod.UsersReads()

	ad := admin.New(d, provide("admin", admin.Providers{
		Sources: []adminport.MetricSource{
			us.Metrics(), mod.Port().Metrics(), ch.MetricSource(), sb.MetricSource(),
		},
		Users: us.Directory(),
		Sections: slices.Concat(us.DetailSections(), []adminport.UserDetailSection{ph.Port().Section()},
			mod.Port().Sections(), []adminport.UserDetailSection{ch.UserDetailSection(), sb.UserDetailSection()}),
	}))
	mdLate.staff = ad.ModerationReads()

	return []Module{
		fl,
		ac,
		au,
		sb,
		ph,
		us,
		sp,
		sf,
		ch,
		mod,
		ad,
		notifications.New(d, provide("notifications", notifications.Providers{
			Accounts: us.Members(), Blocks: sf.Port(), Matches: notificationsNoMatches{}, Chats: ch.Port(), Swipes: notificationsNoSwipes{}, Verifications: mod.Port(),
			MailMembers: us.NotificationsReads(), Photos: ph.NotificationsReads(), Admins: ad.NotificationsReads(),
		})),
		realtime.New(d, provide("realtime", realtime.Providers{Sources: []realtimeport.Source{ch}})),
	}
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
