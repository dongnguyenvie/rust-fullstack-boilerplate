package app

import (
	"context"
	"errors"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	authport "api/module/auth/port"
	moderationbiz "api/module/moderation/biz"
	notificationsport "api/module/notifications/port"
	photosbiz "api/module/photos/biz"
	profilesbiz "api/module/profiles/biz"
	safetybiz "api/module/safety/biz"
	usersport "api/module/users/port"
)

// No-op adapters for providers that are not merged yet. Each has a TODO naming the phase that
// replaces it; a module phase that wires a cross-module interface to a no-op adds one here.

// errNotImplemented is returned by every no-op adapter.
var errNotImplemented = errors.New("not implemented yet")

// noopMetricSource stands in for the modules that count the dashboard metrics: it measures
// nothing, so the nightly job writes no row for it.
// TODO(HF-3.x): swipes, matches, chats, moderation and subscriptions provide their MetricSource
// and replace this (users provides its own since HF-2.3).
type noopMetricSource struct{}

func (noopMetricSource) Metrics() []enum.AdminMetric { return nil }

func (noopMetricSource) Compute(context.Context, adminport.MetricDay, bool) ([]adminport.MetricValue, error) {
	return nil, nil
}

// noopPushGate stands in for the quiet rules of a push, which read members, blocks, matches, chats,
// calls, swipes and verification requests: it skips every push, so none is sent until the dating
// modules provide the real gate.
// TODO(HF-3): the matches, chats, swipes and moderation phases implement notificationsport.PushGate.
type noopPushGate struct{}

func (noopPushGate) Allow(context.Context, notificationsport.PushJob) (notificationsport.PushContext, bool, error) {
	return notificationsport.PushContext{}, false, nil
}

func (noopPushGate) Badge(context.Context, string) (*int, error) { return nil, nil }

// noopPhotoFiles stands in for the files module in photos: no upload slot can be made.
// TODO(HF-2.4): the files module's port provides presign, confirm, attach and release.
type noopPhotoFiles struct{}

func (noopPhotoFiles) Presign(context.Context, string, photosbiz.UploadRequest) (photosbiz.UploadSlot, error) {
	return photosbiz.UploadSlot{}, errNotImplemented
}

func (noopPhotoFiles) Confirm(context.Context, string, string) (photosbiz.UploadedFile, error) {
	return photosbiz.UploadedFile{}, errNotImplemented
}

func (noopPhotoFiles) Attach(context.Context, string, string) (bool, error) { return false, nil }

func (noopPhotoFiles) Release(context.Context, string) error { return nil }

// noopOnboarding stands in for the users module in photos: nobody has finished onboarding, so
// the photo minimum never applies.
// TODO(HF-2.3): the users module's port answers from users.onboarding_completed_at.
type noopOnboarding struct{}

func (noopOnboarding) OnboardingCompleted(context.Context, string) (bool, error) { return false, nil }

// noopObjects stands in for whole-object reads and writes of the bucket (blurred copies): the
// likes-you blur stays null.
// TODO(HF-2.4): uploadprovider gains Get / Put (s3 GetObject / PutObject) and is wired here.
type noopObjects struct{}

func (noopObjects) Get(context.Context, string) ([]byte, error) { return nil, errNotImplemented }

func (noopObjects) Put(context.Context, string, []byte, string) error { return errNotImplemented }

// Copy is for moderation (rejected copies, MOD-7) and safety (report evidence, SAF-34); a failed
// evidence copy keeps the original key.
func (noopObjects) Copy(context.Context, string, string) error { return errNotImplemented }

// noopMembers stands in for the users module in profiles: no member is found.
// TODO(HF-2.3): the users module's port provides the member reads, interestedIn and the
// ACTIVE / PAUSED transition.
type noopMembers struct{}

func (noopMembers) Member(context.Context, string) (*profilesbiz.Member, error) { return nil, nil }

func (noopMembers) SetInterestedIn(context.Context, string, []enum.Gender) error { return nil }

func (noopMembers) TransitionStatus(context.Context, string, enum.MemberStatus, enum.MemberStatus) (bool, error) {
	return false, nil
}

func (noopMembers) Visible(context.Context, []string) ([]profilesbiz.PublicMember, error) {
	return nil, nil
}

func (noopMembers) Viewer(context.Context, string) (profilesbiz.Viewer, error) {
	return profilesbiz.Viewer{Locale: string(enum.LocaleEn)}, nil
}

// noopPassports stands in for the users module's Passport: nobody is passporting.
// TODO(HF-2.3): the users module's port provides the applied passports.
type noopPassports struct{}

func (noopPassports) Applied(context.Context, []string, string) (map[string]profilesbiz.AppliedPassport, error) {
	return map[string]profilesbiz.AppliedPassport{}, nil
}

// noopBanList stands in for the ban list of moderation: nobody is banned.
// TODO(HF-3.4): the moderation phase provides the ban-list checker.
type noopBanList struct{}

func (noopBanList) IsBanned(context.Context, authport.BanListQuery) (bool, error) { return false, nil }

// noopSanctionAppeals stands in for the appeal offer of a ban or suspension refusal: the refusal
// then carries no appeal fields.
// TODO(HF-3.4): the moderation phase provides the sanction appeals.
type noopSanctionAppeals struct{}

func (noopSanctionAppeals) ForUser(context.Context, string) (authport.AppealOffer, error) {
	return authport.AppealOffer{}, errNotImplemented
}

func (noopSanctionAppeals) ForBanList(context.Context, authport.BanListQuery) (authport.AppealOffer, error) {
	return authport.AppealOffer{}, errNotImplemented
}

// noopPhotos stands in for the photo counts of onboarding: none, so onboarding stops at PHOTOS.
// TODO(HF-3.1): the photos phase provides the counts.
type noopPhotos struct{}

func (noopPhotos) CountUsable(context.Context, string) (int, error) { return 0, nil }
func (noopPhotos) CountActive(context.Context, string) (int, error) { return 0, nil }

// noopAdminUserIndex stands in for the member search filters other modules own (report id, tier,
// flagged, open report): no member matches them.
// TODO(HF-3.4): moderation and safety provide the report, flag and open-report filters
// (subscriptions answers the tier filter through adminUserIndex).
type noopAdminUserIndex struct{}

func (noopAdminUserIndex) ReportedUserOf(context.Context, string) (string, bool, error) {
	return "", false, nil
}

func (noopAdminUserIndex) PaidUserIDs(context.Context, enum.SubscriptionTier) ([]string, error) {
	return []string{}, nil
}
func (noopAdminUserIndex) FlaggedUserIDs(context.Context) ([]string, error) { return []string{}, nil }
func (noopAdminUserIndex) OpenReportedUserIDs(context.Context) ([]string, error) {
	return []string{}, nil
}

// noopSwipeGuard stands in for the hard swipe rate limits (SAF-24, SAF-27): never over a limit.
// TODO(HF-3.4): the safety module provides the guard.
type noopSwipeGuard struct{}

func (noopSwipeGuard) Consume(context.Context, string, time.Time) (*time.Time, error) {
	return nil, nil
}

// adminUserIndex is the member search index of users: subscriptions answers the tier filter, the
// rest stands in for moderation and safety (noopAdminUserIndex).
type adminUserIndex struct {
	noopAdminUserIndex
	paid interface {
		PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier) ([]string, error)
	}
}

// noopSafetyMembers stands in for the users and profiles modules in safety: no member exists, so
// no one can be blocked or reported yet.
// TODO(HF-2.3): the users module's port provides the status, snapshot, cards and identities.
type noopSafetyMembers struct{}

func (noopSafetyMembers) Exists(context.Context, string) (bool, error) { return false, nil }

func (noopSafetyMembers) Status(context.Context, string) (enum.MemberStatus, bool, error) {
	return "", false, nil
}

func (noopSafetyMembers) TransitionStatus(context.Context, string, enum.MemberStatus, enum.MemberStatus) (bool, error) {
	return false, nil
}

func (noopSafetyMembers) Snapshot(context.Context, string) (*safetybiz.ProfileText, []safetybiz.SourcePhoto, error) {
	return nil, nil, nil
}

func (noopSafetyMembers) Cards(context.Context, string, []string) (map[string]safetybiz.Card, error) {
	return map[string]safetybiz.Card{}, nil
}

func (noopSafetyMembers) Identities(context.Context, string) (safetybiz.Identities, error) {
	return safetybiz.Identities{}, nil
}

func (noopSafetyMembers) IdentityChanges(context.Context, time.Time, int) ([]safetybiz.IdentityStamp, error) {
	return nil, nil
}

// noopSafetyMatches stands in for the matches module in safety: a block ends no match.
// TODO(HF-3.2): the matches module's port ends a pair's match and lists the ended ones.
type noopSafetyMatches struct{}

func (noopSafetyMatches) EndBetween(context.Context, string, string, string, string) error {
	return nil
}

func (noopSafetyMatches) EndedSince(context.Context, string, time.Time, int) ([]safetybiz.EndedMatch, error) {
	return nil, nil
}

// noopConversations stands in for the chats module in safety: there is no conversation to snapshot.
// TODO(HF-3.3): the chats module's port provides the shared-conversation check and the last messages.
type noopConversations struct{}

func (noopConversations) Shared(context.Context, string, string, string) (bool, error) {
	return false, nil
}

func (noopConversations) OfPair(context.Context, string, string) (string, error) { return "", nil }

func (noopConversations) Last(context.Context, string, int) ([]safetybiz.ChatMessage, bool, error) {
	return nil, false, nil
}

// noopSwipes stands in for the swipes module in safety: no one swiped, so no bot is flagged.
// TODO(HF-3.2): the swipes module's port provides the like statistics.
type noopSwipes struct{}

func (noopSwipes) LikeStats(context.Context, string, int) (safetybiz.LikeStats, error) {
	return safetybiz.LikeStats{}, nil
}

func (noopSwipes) SwipersSince(context.Context, time.Time) ([]string, error) { return nil, nil }

// noopAccounts stands in for the users and auth modules in moderation: no member is found, so a
// sanction answers NOT_FOUND and no status moves until they are merged.
// TODO(HF-2.3): the users and auth ports provide the status, sessions, ended matches and identities.
type noopAccounts struct{}

func (noopAccounts) States(context.Context, []string) (map[string]moderationbiz.AccountState, error) {
	return map[string]moderationbiz.AccountState{}, nil
}

func (noopAccounts) SetStatus(context.Context, string, enum.MemberStatus, *time.Time) error {
	return nil
}

func (noopAccounts) RevokeSessions(context.Context, string) error { return nil }

func (noopAccounts) EndMatches(context.Context, string) error { return nil }

func (noopAccounts) IdentityValues(context.Context, string) ([]moderationbiz.IdentityValue, error) {
	return nil, nil
}

func (noopAccounts) ExpiredSuspensions(context.Context, time.Time, int) ([]string, error) {
	return nil, nil
}

// noopChats stands in for the chats module in moderation: a chat photo decision changes nothing.
// TODO(HF-3.3): the chats module's port shows or removes a chat photo.
type noopChats struct{}

func (noopChats) ResolvePhoto(context.Context, string, bool) error { return nil }

// noopVerificationFiles stands in for the files module in moderation: no selfie slot can be made.
// TODO(HF-2.4): the files module's port provides presign, confirm (with the object key), attach and release.
type noopVerificationFiles struct{}

func (noopVerificationFiles) Presign(context.Context, string, string, int) (moderationbiz.UploadSlot, error) {
	return moderationbiz.UploadSlot{}, errNotImplemented
}

func (noopVerificationFiles) Confirm(context.Context, string, string) (moderationbiz.UploadedFile, error) {
	return moderationbiz.UploadedFile{}, errNotImplemented
}

func (noopVerificationFiles) Attach(context.Context, string, string) (bool, error) { return false, nil }

func (noopVerificationFiles) Release(context.Context, string) error { return nil }

func (a adminUserIndex) PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier) ([]string, error) {
	return a.paid.PaidUserIDs(ctx, tier)
}

// latePassports hands the users module's passports to subscriptions, which is built first because
// users needs its entitlements (DIS-115).
type latePassports struct{ p usersport.Passports }

func (l *latePassports) ClearPassport(ctx context.Context, userID string) error {
	if l.p == nil {
		return nil
	}
	return l.p.ClearPassport(ctx, userID)
}
