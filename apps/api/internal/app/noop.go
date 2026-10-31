package app

import (
	"context"
	"errors"
	"io"

	"api/common/paging"
	"api/component/imageproc"
	"api/component/storeverify"
	"api/internal/enum"
	adminport "api/module/admin/port"

	notificationsport "api/module/notifications/port"
	realtimeport "api/module/realtime/port"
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

// noopBlocks stands in for the blocked pairs the chats module checks (CHA-29): no pair is blocked.
// TODO(HF-3.4): safety provides the block checker and replaces this.
type noopBlocks struct{}

func (noopBlocks) BlockedAmong(context.Context, string, []string) (map[string]bool, error) {
	return map[string]bool{}, nil
}

// noopProfiles stands in for the public profile cards of the chats module: no card, so a
// conversation's `other` is null.
// TODO(HF-3.1): profiles provides the public profiles and replaces this.
type noopProfiles struct{}

func (noopProfiles) PublicProfiles(context.Context, string, []string) (map[string]any, error) {
	return map[string]any{}, nil
}

// noopMatchEvents documents the two realtime events of the matches module (the former matchCreated
// and matchRemoved subscriptions) until it declares them with their payload types.
// TODO(HF-3.2): matches implements realtimeport.Source and replaces this in modules.go.
type noopMatchEvents struct{}

func (noopMatchEvents) RealtimeEvents() []realtimeport.Event {
	return []realtimeport.Event{
		{Type: "matchCreated", Name: "MatchCreatedEvent", Payload: noopMatchCreated{},
			Summary: "The member who liked first sees \"It's a match\" in an open app."},
		{Type: "matchRemoved", Name: "MatchRemovedEvent", Payload: noopMatchRemoved{},
			Summary: "A match ended; no reason and no actor (MAT-31)."},
	}
}

type noopMatchCreated struct {
	Match map[string]any `json:"match" doc:"The Match of the matches module"`
}

type noopMatchRemoved struct {
	MatchID string `json:"matchId"`
}
