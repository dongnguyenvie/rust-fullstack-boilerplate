package app

import (
	"context"
	"errors"
	"io"
	"time"

	"api/common/paging"
	"api/component/imageproc"
	"api/component/storeverify"
	"api/internal/enum"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"

	notificationsport "api/module/notifications/port"
)

// No-op adapters for providers that are not merged yet. Each has a TODO naming the phase that
// replaces it; a module phase that wires a cross-module interface to a no-op adds one here.

// errNotImplemented is returned by every no-op adapter.
var errNotImplemented = errors.New("not implemented yet")

// noopImages stands in for the image processor.
// TODO(HF-3.1): the photos phase picks the imageproc driver and replaces this.
type noopImages struct{}

func (noopImages) Probe(context.Context, io.Reader) (imageproc.Info, error) {
	return imageproc.Info{}, errNotImplemented
}

func (noopImages) Process(context.Context, io.Reader, imageproc.Options) (imageproc.Image, error) {
	return imageproc.Image{}, errNotImplemented
}

// noopStore stands in for the App Store and Google Play verifiers.
// TODO(HF-3.5): the subscriptions phase adds the real verifiers.
type noopStore struct{}

func (noopStore) Verify(context.Context, storeverify.Purchase) (storeverify.Transaction, error) {
	return storeverify.Transaction{}, errNotImplemented
}

func (noopStore) DecodeNotification(context.Context, []byte) (storeverify.Notification, error) {
	return storeverify.Notification{}, errNotImplemented
}

// noopMetricSource stands in for the modules that count the dashboard metrics: it measures
// nothing, so the nightly job writes no row for it.
// TODO(HF-2.3, HF-3.x): users, swipes, matches, chats, moderation and subscriptions provide
// their MetricSource and replace this.
type noopMetricSource struct{}

func (noopMetricSource) Metrics() []enum.AdminMetric { return nil }

func (noopMetricSource) Compute(context.Context, adminport.MetricDay, bool) ([]adminport.MetricValue, error) {
	return nil, nil
}

// noopUserDirectory stands in for the member search of the admin console: no member is found.
// TODO(HF-2.3): the users module provides the directory and the detail sections.
type noopUserDirectory struct{}

func (noopUserDirectory) Search(context.Context, adminport.UserSearch) (paging.Page[adminport.UserListItem], error) {
	return paging.Page[adminport.UserListItem]{Data: []adminport.UserListItem{}}, nil
}

func (noopUserDirectory) Exists(context.Context, string) (bool, error) { return false, nil }

// noopPushGate stands in for the quiet rules of a push, which read members, blocks, matches, chats,
// calls, swipes and verification requests: it skips every push, so none is sent until the dating
// modules provide the real gate.
// TODO(HF-3): the matches, chats, swipes and moderation phases implement notificationsport.PushGate.
type noopPushGate struct{}

func (noopPushGate) Allow(context.Context, notificationsport.PushJob) (notificationsport.PushContext, bool, error) {
	return notificationsport.PushContext{}, false, nil
}

func (noopPushGate) Badge(context.Context, string) (*int, error) { return nil, nil }

// noopProfiles stands in for the public profile cards of the dating modules: no card is found, so
// decks, matches and likes-you list nobody.
// TODO(HF-3.1): the profiles module renders discoveryport.PublicProfile and replaces this.
type noopProfiles struct{}

func (noopProfiles) PublicProfiles(context.Context, string, []string) (map[string]discoveryport.PublicProfile, error) {
	return map[string]discoveryport.PublicProfile{}, nil
}

// noopLikePreviews stands in for the blurred main-photo URLs (MAT-27): every tile has no image.
// TODO(HF-3.1): the photos module provides the blurred previews.
type noopLikePreviews struct{}

func (noopLikePreviews) BlurredPreviews(context.Context, []string) (map[string]string, error) {
	return map[string]string{}, nil
}

// noopBlocks stands in for the blocked pairs: nobody is blocked.
// TODO(HF-3.4): the safety module provides BlockedAmong.
type noopBlocks struct{}

func (noopBlocks) BlockedAmong(context.Context, string, []string) (map[string]bool, error) {
	return map[string]bool{}, nil
}

// noopSwipeGuard stands in for the hard swipe rate limits (SAF-24, SAF-27): never over a limit.
// TODO(HF-3.4): the safety module provides the guard.
type noopSwipeGuard struct{}

func (noopSwipeGuard) Consume(context.Context, string, time.Time) (*time.Time, error) {
	return nil, nil
}

// noopEntitlements stands in for the plan values: every member is on the free tier (SUB-1: 50
// likes per 12 h, 1 super like a day, no Boost, no paid feature).
// TODO(HF-3.5): the subscriptions module provides the entitlements.
type noopEntitlements struct{}

func (noopEntitlements) Has(context.Context, string, enum.PaidFeature) (bool, error) {
	return false, nil
}

func (noopEntitlements) Quota(_ context.Context, _ string, kind enum.QuotaKind) (*int, error) {
	free := map[enum.QuotaKind]int{enum.QuotaKindLikes: 50, enum.QuotaKindSuperLikes: 1, enum.QuotaKindBoosts: 0}
	n := free[kind]
	return &n, nil
}

// noopBalances stands in for the purchased consumables: none to spend.
// TODO(HF-3.5): the subscriptions module provides the balances.
type noopBalances struct{}

func (noopBalances) Balance(context.Context, string, enum.ConsumableKind) (int, error) { return 0, nil }

func (noopBalances) Spend(context.Context, string, enum.ConsumableKind, string) (bool, error) {
	return false, nil
}

func (noopBalances) Restore(context.Context, string, enum.ConsumableKind, string) error { return nil }
