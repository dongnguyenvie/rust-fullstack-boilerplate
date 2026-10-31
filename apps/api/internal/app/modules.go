package app

import (
	"context"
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
	matchesmodel "api/module/matches/model"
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

// modules is the one list of modules. Each module phase appends one line, e.g.
//
//	auth.New(d),
func modules(d platform.Deps) []Module {
	w := &wiring{}
	fl := files.New(d)
	ph := photos.New(d, provide("photos", photos.Providers{Files: photosFiles{fl.Port()}, Members: onboarding{w}, Objects: photosObjects{d.Uploads}}))
	sfMembers, sfMatches := safetyMembers{w: w, photos: ph.Port()}, safetyMatches{w}
	sf := safety.New(d, provide("safety", safety.Providers{
		Members: sfMembers, MatchEnder: sfMatches, EndedMatches: sfMatches, Snapshots: sfMembers, Cards: sfMembers,
		IdentitySource: sfMembers, Conversations: safetyConversations{w}, Objects: safetyObjects{d.Uploads}, Swipes: safetySwipes{w},
	}))
	w.blocks = sf.Port()
	mdProfiles, mdPhotos, mdSafety, mdLate := &moderationProfiles{}, ph.ModerationReads(), sf.ModerationReads(), &moderationLate{}
	mod := moderation.New(d, provide("moderation", moderation.Providers{
		Accounts: moderationAccounts{w}, ProfileFields: mdProfiles, Badges: mdProfiles, Flags: sf.Port(), ChatPhotos: moderationChats{w},
		Reports: mdSafety, UserFlags: mdSafety, Staff: mdLate, DemoMembers: mdLate,
		Originals: ph.Port(), Removals: ph.Port(), PhotoRows: mdPhotos, MediaStatus: mdPhotos, PendingMedia: mdPhotos,
		ApprovedMedia: mdPhotos, Photos: mdPhotos, Files: verificationFiles{fl.Port()},
	}))
	w.moderation = mod.Port()
	ac := appconfig.New(d)
	auLate := &authLate{}
	au := auth.New(d, provide("auth", auth.Providers{Members: authMembers{auLate}, BanList: banList{w}, Appeals: sanctionAppeals{w}, Legal: ac.Legal()}))
	w.revoke = au.Accounts().RevokeAllSessions
	sbLate := &subscriptionsLate{}
	sbUsers := subscriptionsUsers{sbLate}
	sb := subscriptions.New(d, provide("subscriptions", subscriptions.Providers{
		Passports: sbUsers, Accounts: sbUsers, DemoMembers: sbUsers, Devices: au.SubscriptionsReads(),
	}))
	exp := &usersExports{photos: ph, safety: sf, subscriptions: sb}
	us := users.New(d, provide("users", users.Providers{
		Accounts: au.Accounts(), Identities: au.UsersReads(), BanList: banList{w}, Photos: ph.Port(), Entitlements: sb.Entitlements(),
		AdminIndex: usersAdminIndex{paid: sb.UsersReads(), moderation: usersModeration{mod.Port(), mod.UsersReads()}}, Exports: exp,
	}))
	w.users, w.passports = us.Members(), us.Passports()
	mdLate.demo = us.MatchesReads()
	sp := support.New(d, provide("support", support.Providers{Files: fl.Port(), Members: us.SupportReads()}))
	auLate.members = us.AuthReads()
	sbLate.reads, sbLate.passports = us.SubscriptionsReads(), us.Passports()
	pr := profiles.New(d, provide("profiles", profiles.Providers{
		Members: profileMembers{w}, Passports: profilePassports{w}, Blocks: sf.Port(), Entitlements: sb.Entitlements(), Photos: ph.Port(),
	}))
	mdProfiles.p = pr.ModerationReads()
	mtLate := &matchesLate{}
	mt := matches.New(d, provide("matches", matches.Providers{
		Profiles: pr.Port(), Blocks: sf.Port(), Entitlements: sb.Entitlements(), Previews: ph.Port(),
		Likes: matchesSwipes{mtLate}, Likers: matchesSwipes{mtLate}, Conversations: matchesChats{mtLate},
		ActiveMembers: us.MatchesReads(), DemoMembers: us.MatchesReads(),
	}))
	sw := swipes.New(d, provide("swipes", swipes.Providers{
		Profiles: pr.Port(), Blocks: sf.Port(), Entitlements: sb.Entitlements(), Balances: sb.Balances(),
		Guard: swipeGuard{check: sf.Port().SwipeCheck}, Matcher: mt.Matcher(), Members: us.SwipesReads(),
		DemoMembers: us.SwipesReads(), Photos: ph.Port(), Matches: mt.SwipesReads(),
	}))
	ch := chats.New(d, provide("chats", chats.Providers{
		Files: fl.Port(), Blocks: sf.Port(), Profiles: pr.Port(), ProfileDetails: pr.ChatsReads(),
		Members: us.ChatsReads(), Matches: mt.ChatsReads(),
	}))
	mtLate.swipes, mtLate.chats = sw.MatchesReads(), ch.MatchesReads()
	w.profiles, w.matches, w.chats, w.swipes = pr.Port(), mt.Port(), ch.Port(), sw.Reads()
	exp.profiles, exp.matches, exp.swipes, exp.chats = pr, mt, sw, ch
	w.endMatches = func(ctx context.Context, userID string) error {
		_, err := mt.Ender().EndAllFor(ctx, userID, matchesmodel.EndedBanned, nil)
		return err
	}
	w.resolve = ch.Port().ResolvePhoto
	ntLate := &notificationsLate{}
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
	ms := []Module{
		ad,
		fl,
		ac,
		sp,
		notifications.New(d, provide("notifications", notifications.Providers{
			Accounts: us.Members(), Blocks: sf.Port(), Matches: mt.Port(), Chats: ch.Port(), Swipes: sw.Reads(), Verifications: mod.Port(),
			MailMembers: us.NotificationsReads(), Photos: ph.NotificationsReads(), Admins: notificationsAdmins{ntLate},
		})),
		// Before the modules that document realtime events on its operation (matches).
		realtime.New(d, provide("realtime", realtime.Providers{Sources: []realtimeport.Source{ch}})),
		ph,
		pr,
		au,
		us,
		discovery.New(d, provide("discovery", discovery.Providers{
			Members: us.DiscoveryReads(), Profiles: pr.Port(), CandidateProfiles: pr.DiscoveryReads(), Photos: ph.DiscoveryReads(),
			Entitlements: sb.Entitlements(), Holders: sb.DiscoveryReads(), Balances: sb.Balances(), Previews: ph.Port(),
			Likes: sw.DiscoveryReads(), Exclusions: []discoveryport.ExclusionProvider{sw.Deck(), mt.Deck()}, Likers: sw.DeckLikers(),
		})),
		sw,
		mt,
		ch,
		sf,
		mod,
		sb,
	}
	ntLate.bind(ms)
	return ms
}

// noJobs ignores registrations (the OpenAPI dump runs no job).
type noJobs struct{}

func (noJobs) Register(string, queue.Handler, ...queue.HandlerOption) {}
func (noJobs) Schedule(string, string, string, []byte) error          { return nil }
