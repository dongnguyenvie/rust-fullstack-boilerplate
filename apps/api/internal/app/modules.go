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
	"api/module/discovery"
	discoveryport "api/module/discovery/port"
	"api/module/files"
	"api/module/matches"
	"api/module/moderation"
	"api/module/notifications"
	"api/module/photos"
	"api/module/profiles"
	"api/module/realtime"
	realtimeport "api/module/realtime/port"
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
		Files: photosFiles{fl.Port()}, Members: photosMembers{phLate}, Objects: photosObjects{d.Uploads},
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
	sfMatches := safetyMatches{sfLate}
	sf := safety.New(d, provide("safety", safety.Providers{
		Members: sfMembers, MatchEnder: sfMatches, EndedMatches: sfMatches, Snapshots: sfMembers, Cards: sfMembers,
		IdentitySource: sfMembers, Conversations: safetyConversations{sfLate}, Objects: safetyObjects{d.Uploads}, Swipes: safetySwipes{sfLate},
	}))
	exports.safety = sf

	pr := profiles.New(d, provide("profiles", profiles.Providers{
		Members: profilesMembers{members: us.Members(), reads: us.ProfilesReads()}, Passports: profilesPassports{us.Passports()},
		Blocks: sf.Port(), Entitlements: sb.Entitlements(), Photos: ph.Port(),
	}))
	sfLate.profiles, exports.profiles = pr.Port(), pr

	mtLate := &matchesLate{}
	mt := matches.New(d, provide("matches", matches.Providers{
		Profiles: pr.Port(), Blocks: sf.Port(), Entitlements: sb.Entitlements(), Previews: ph.Port(),
		Likes: matchesSwipes{mtLate}, Likers: matchesSwipes{mtLate}, Conversations: matchesChats{mtLate},
		ActiveMembers: us.MatchesReads(), DemoMembers: us.MatchesReads(),
	}))
	sfLate.matches, exports.matches = mt.Port(), mt

	sw := swipes.New(d, provide("swipes", swipes.Providers{
		Profiles: pr.Port(), Blocks: sf.Port(), Entitlements: sb.Entitlements(), Balances: sb.Balances(),
		Guard: swipesGuard{check: sf.Port().SwipeCheck}, Matcher: mt.Matcher(), Members: us.SwipesReads(),
		DemoMembers: us.SwipesReads(), Photos: ph.Port(), Matches: mt.SwipesReads(),
	}))
	sfLate.swipes, mtLate.swipes, exports.swipes = sw.Reads(), sw.MatchesReads(), sw

	ch := chats.New(d, provide("chats", chats.Providers{
		Files: fl.Port(), Blocks: sf.Port(), Profiles: pr.Port(), ProfileDetails: pr.ChatsReads(),
		Members: us.ChatsReads(), Matches: mt.ChatsReads(),
	}))
	sfLate.chats, mtLate.chats, exports.chats = ch.SafetyReads(), ch.MatchesReads(), ch

	mdLate := &moderationLate{}
	mdPhotos, mdSafety := ph.ModerationReads(), sf.ModerationReads()
	mod := moderation.New(d, provide("moderation", moderation.Providers{
		Accounts:      moderationAccounts{members: us.Members(), sessions: au.Accounts(), matches: mt.Ender()},
		ProfileFields: pr.ModerationReads(), Badges: pr.ModerationReads(), Flags: sf.Port(), ChatPhotos: ch.Port(),
		Reports: mdSafety, UserFlags: mdSafety, Staff: moderationStaff{mdLate}, DemoMembers: us.MatchesReads(),
		Originals: ph.Port(), Removals: ph.Port(), PhotoRows: mdPhotos, MediaStatus: mdPhotos, PendingMedia: mdPhotos,
		ApprovedMedia: mdPhotos, Photos: mdPhotos, Files: moderationFiles{fl.Port()},
	}))
	auLate.moderation = mod.Port()
	usLate.moderation, usLate.moderationReads = mod.Port(), mod.UsersReads()

	ad := admin.New(d, provide("admin", admin.Providers{
		Sources: []adminport.MetricSource{
			us.Metrics(), mod.Port().Metrics(), sw.MetricSource(), mt.MetricSource(), ch.MetricSource(), sb.MetricSource(),
		},
		Users: us.Directory(),
		Sections: slices.Concat(us.DetailSections(), []adminport.UserDetailSection{ph.Port().Section(), pr.Port().Section()},
			mod.Port().Sections(), []adminport.UserDetailSection{sw.UserDetailSection(), mt.UserDetailSection(),
				ch.UserDetailSection(), sb.UserDetailSection()}),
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
		pr,
		mt,
		sw,
		ch,
		mod,
		ad,
		notifications.New(d, provide("notifications", notifications.Providers{
			Accounts: us.Members(), Blocks: sf.Port(), Matches: mt.Port(), Chats: ch.Port(), Swipes: sw.Reads(), Verifications: mod.Port(),
			MailMembers: us.NotificationsReads(), Photos: ph.NotificationsReads(), Admins: ad.NotificationsReads(),
		})),
		realtime.New(d, provide("realtime", realtime.Providers{Sources: []realtimeport.Source{ch, mt}})),
		discovery.New(d, provide("discovery", discovery.Providers{
			Members: us.DiscoveryReads(), Profiles: pr.Port(), CandidateProfiles: pr.DiscoveryReads(), Photos: ph.DiscoveryReads(),
			Entitlements: sb.Entitlements(), Holders: sb.DiscoveryReads(), Balances: sb.Balances(), Previews: ph.Port(),
			Likes: sw.DiscoveryReads(), Exclusions: []discoveryport.ExclusionProvider{sw.Deck(), mt.Deck()}, Likers: sw.DeckLikers(),
		})),
	}
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
