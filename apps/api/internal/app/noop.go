package app

import (
	"context"
	"errors"
	"io"

	"api/component/imageproc"
	"api/component/storeverify"
	"api/internal/enum"
	adminport "api/module/admin/port"
	authport "api/module/auth/port"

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

// noopEntitlements stands in for the plan features: no member has one (passport refused).
// TODO(HF-3.5): the subscriptions phase provides the entitlements.
type noopEntitlements struct{}

func (noopEntitlements) Has(context.Context, string, enum.PaidFeature) (bool, error) {
	return false, nil
}

// noopAdminUserIndex stands in for the member search filters other modules own (report id, tier,
// flagged, open report): no member matches them.
// TODO(HF-3.4, HF-3.5): moderation, safety and subscriptions provide the index.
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
