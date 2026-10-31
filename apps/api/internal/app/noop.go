package app

import (
	"context"
	"time"

	"api/internal/enum"
	notificationsport "api/module/notifications/port"
	safetybiz "api/module/safety/biz"
	usersport "api/module/users/port"
)

// No-op adapters for providers that are not merged yet. Each has a TODO naming the phase that
// replaces it; a module phase that wires a cross-module interface to a no-op adds one here.

// noopPushGate stands in for the quiet rules of a push, which read members, blocks, matches, chats,
// calls, swipes and verification requests: it skips every push, so none is sent until the dating
// modules provide the real gate.
// TODO(HF-3): the matches, chats, swipes and moderation phases implement notificationsport.PushGate.
type noopPushGate struct{}

func (noopPushGate) Allow(context.Context, notificationsport.PushJob) (notificationsport.PushContext, bool, error) {
	return notificationsport.PushContext{}, false, nil
}

func (noopPushGate) Badge(context.Context, string) (*int, error) { return nil, nil }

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
