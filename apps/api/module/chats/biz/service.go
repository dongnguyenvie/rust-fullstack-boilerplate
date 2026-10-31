// Package biz is the use cases of the chats module: conversations per match, messages (text,
// photo, GIF, voice), unsend, read receipts, typing and viewing presence, unread counts,
// icebreakers, the "Are you sure?" classifier, rate limits, video calls, retention, and the
// realtime events that replace the GraphQL subscriptions. Every member call checks reachability
// first (CHA-29, access.go).
package biz

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"

	"api/common/clock"
	"api/common/ids"
	"api/component/cache"
	"api/component/observability"
	"api/component/pubsub"
	"api/component/queue"
	"api/component/ratelimit"
	"api/component/realtime"
	filesport "api/module/files/port"
	profilesport "api/module/profiles/port"
)

// ErrDuplicate is returned by the store when a unique key (sender + clientMessageId, call id)
// already exists.
var ErrDuplicate = errors.New("chats: duplicate")

// Store is what the use cases need from the database.
type Store interface {
	accessStore
	conversationsStore
	lifecycleStore
	messagesStore
	presenceStore
	callsStore
	icebreakersStore
	retentionStore
	adminStore
	portStore
}

// BlockChecker tells which of others are in a blocked pair with userID, in either direction
// (provided by safety, HF-3.4).
type BlockChecker interface {
	BlockedAmong(ctx context.Context, userID string, others []string) (map[string]bool, error)
}

// Profiles returns the public profile cards of members as viewerID may see them; a member not
// visible right now is missing from the map (provided by profiles, HF-3.1).
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]profilesport.PublicProfile, error)
}

// Deps are what the service is built from.
type Deps struct {
	Store      Store
	Files      filesport.Files
	Blocks     BlockChecker
	Profiles   Profiles
	Gifs       GifProvider
	Video      VideoProvider
	Classifier Classifier
	Cache      cache.Cache
	RateLimit  ratelimit.Limiter
	PubSub     pubsub.PubSub
	Realtime   realtime.Sender
	Jobs       queue.Enqueuer
	Analytics  observability.Analytics
	Clock      clock.Clock
	Log        *slog.Logger
}

// Service is the chats use cases.
type Service struct {
	store      Store
	files      filesport.Files
	blocks     BlockChecker
	profiles   Profiles
	gifs       GifProvider
	video      VideoProvider
	classifier Classifier
	cache      cache.Cache
	limiter    ratelimit.Limiter
	pubsub     pubsub.PubSub
	realtime   realtime.Sender
	jobs       queue.Enqueuer
	analytics  observability.Analytics
	clock      clock.Clock
	log        *slog.Logger
}

// New returns the service.
func New(d Deps) *Service {
	return &Service{
		store: d.Store, files: d.Files, blocks: d.Blocks, profiles: d.Profiles, gifs: d.Gifs, video: d.Video,
		classifier: d.Classifier, cache: d.Cache, limiter: d.RateLimit, pubsub: d.PubSub, realtime: d.Realtime,
		jobs: d.Jobs, analytics: d.Analytics, clock: d.Clock, log: d.Log,
	}
}

// publish sends a domain event after commit; a failure is logged, never returned (listeners are
// best effort, as with the NestJS event emitter).
func (s *Service) publish(ctx context.Context, topic string, payload any) {
	raw, err := json.Marshal(payload)
	if err == nil {
		err = s.pubsub.Publish(context.WithoutCancel(ctx), topic, raw)
	}
	if err != nil {
		s.log.WarnContext(ctx, "chats: publish failed", "topic", topic, "err", err)
	}
}

// send pushes a realtime event to one member's connections; a failure is logged.
func (s *Service) send(ctx context.Context, userID, typ string, data any) {
	e, err := realtime.NewEnvelope(typ, data)
	if err == nil {
		err = s.realtime.SendToUser(context.WithoutCancel(ctx), userID, e)
	}
	if err != nil {
		s.log.WarnContext(ctx, "chats: realtime send failed", "type", typ, "err", err)
	}
}

func contains[T comparable](list []T, v T) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

func ptr[T any](v T) *T { return &v }

func newID() string { return ids.New() }
