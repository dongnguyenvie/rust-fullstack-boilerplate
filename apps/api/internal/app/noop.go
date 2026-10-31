package app

import (
	"context"
	"errors"

	"api/common/paging"
	"api/component/storeverify"
	"api/internal/enum"
	adminport "api/module/admin/port"
	notificationsport "api/module/notifications/port"
	photosbiz "api/module/photos/biz"
	profilesbiz "api/module/profiles/biz"
)

// No-op adapters for providers that are not merged yet. Each has a TODO naming the phase that
// replaces it; a module phase that wires a cross-module interface to a no-op adds one here.

// errNotImplemented is returned by every no-op adapter.
var errNotImplemented = errors.New("not implemented yet")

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

// noopBlocks stands in for the safety module's block checker: no pair is blocked.
// TODO(HF-3.4): the safety module's port answers from the blocks table.
type noopBlocks struct{}

func (noopBlocks) BlockedAmong(context.Context, string, []string) (map[string]bool, error) {
	return map[string]bool{}, nil
}

// noopEntitlements stands in for the subscriptions module: everyone is on the free tier.
// TODO(HF-3.5): the subscriptions module's port answers from the entitlements.
type noopEntitlements struct{}

func (noopEntitlements) Has(context.Context, string, enum.PaidFeature) (bool, error) {
	return false, nil
}
