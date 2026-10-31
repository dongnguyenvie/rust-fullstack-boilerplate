// Package chats is conversations per match, messages (text, photo, GIF, voice), unsend, read
// receipts, typing, unread counts, icebreakers, the "Are you sure?" classifier and video calls
// (chat.md), with their events on GET /v1/realtime. It opens a conversation on matches.created
// and closes it, with its calls, on matches.unmatched; its `chats` lane runs the call timeouts and
// the retention. Its vendor drivers sit in gifs/, video/ and classifier/ (ENG-350).
package chats

import (
	"context"
	"encoding/json"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	adminport "api/module/admin/port"
	"api/module/chats/biz"
	"api/module/chats/classifier"
	"api/module/chats/gifs"
	"api/module/chats/model"
	"api/module/chats/port"
	"api/module/chats/storage"
	chatshttp "api/module/chats/transport/http"
	"api/module/chats/video"
	matchesport "api/module/matches/port"
	realtimeport "api/module/realtime/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Files are the private photo and voice files (files).
	Files biz.Files
	// Blocks reports blocked pairs (safety).
	Blocks biz.Blocks
	// Profiles renders public cards (profiles).
	Profiles biz.Profiles
	// ProfileDetails are the interests, job and school the icebreakers use (profiles).
	ProfileDetails biz.ProfileDetails
	// Members are the status, first name, locale and demo flag of members (users).
	Members biz.Members
	// Matches report whether a conversation's match is active and a pair's match (matches).
	Matches biz.Matches
}

// Module is the chats module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Events: d.Events, Jobs: d.Jobs, Analytics: d.Analytics,
			Cache: d.Cache, RateLimit: d.RateLimit, Announce: chatshttp.NewAnnouncer(d.Realtime, d.Log),
			Gifs: gifProvider(d), Video: videoProvider(d), Classifier: textClassifier(d),
			Files: p.Files, Blocks: p.Blocks, Profiles: p.Profiles, ProfileDetails: p.ProfileDetails,
			Members: p.Members, Matches: p.Matches,
		},
	}
}

// gifProvider is CHA-70: GIPHY with a server-side key; the stub serves placeholders in dev.
func gifProvider(d platform.Deps) biz.GifProvider {
	if d.Config.Chat.GiphyAPIKey != "" {
		return gifs.NewGiphy(d.Config.Chat.GiphyAPIKey, d.Log)
	}
	return gifs.NewStub()
}

// videoProvider is CHA-104, CHA-106: LiveKit when a server is configured; the stub runs the flow
// without media in dev.
func videoProvider(d platform.Deps) biz.VideoProvider {
	c := d.Config.Chat
	if c.LiveKitURL != "" {
		return video.NewLiveKit(c.LiveKitURL, c.LiveKitAPIKey, c.LiveKitAPISecret, d.Log)
	}
	return video.Stub{}
}

// textClassifier is CHA-63: the word list by default; `http` adds the scoring service.
func textClassifier(d platform.Deps) biz.Classifier {
	words := classifier.NewWordList()
	c := d.Config.Chat
	if c.OffensiveTextProvider == "http" {
		return classifier.NewHTTPClassifier(words, c.OffensiveTextURL, c.OffensiveTextThreshold, d.Log)
	}
	return words
}

// Register adds the operations under /v1/conversations, /v1/messages, /v1/chat-uploads,
// /v1/gifs, /v1/calls and /v1/matches/{id}/conversation.
func (m *Module) Register(api huma.API) {
	(&chatshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the `chats` lane (the call timeouts, CHA-110, CHA-113; the daily retention, CHA-27,
// CHA-93) and the match listeners: a new match opens its conversation (CHA-1), an ended one closes
// it with its calls (CHA-24..26, CHA-115).
func (m *Module) Jobs(r queue.Registry) {
	timeout := biz.NewCallTimeout(m.store, m.deps)
	r.Register(model.JobCallTimeout, func(ctx context.Context, j queue.Job) error {
		var p model.CallTimeoutJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		return timeout.Run(ctx, p)
	}, queue.WithAttempts(3), queue.WithBackoff(5*time.Second))
	retention := biz.NewChatsRetention(m.store, m.deps)
	r.Register(model.JobRetention, func(ctx context.Context, _ queue.Job) error {
		return retention.Run(ctx)
	}, queue.WithTimeout(30*time.Minute))
	if err := r.Schedule(model.RetentionScheduleID, model.RetentionSchedule, model.JobRetention, nil); err != nil {
		m.deps.Log.Error("schedule chats retention", "err", err)
	}
	events.Listen(r, model.Lane, matchesport.TopicCreated, biz.NewOnMatchCreated(m.store, m.deps).Run)
	events.Listen(r, model.Lane, matchesport.TopicUnmatched, biz.NewOnMatchUnmatched(m.store, m.deps).Run)
	// gen:jobs
}

// RealtimeEvents implements realtimeport.Source: the five realtime events of chats.
func (m *Module) RealtimeEvents() []realtimeport.Event {
	return []realtimeport.Event{
		{Type: model.EventMessageAdded, Name: "ChatMessageAddedEvent", Payload: chatshttp.ChatMessageData{},
			Summary: "CHA-13: a new message in one of the member's conversations, the member's own sends included (other devices)."},
		{Type: model.EventMessageUnsent, Name: "ChatMessageUnsentEvent", Payload: chatshttp.ChatMessageData{},
			Summary: "CHA-92: a message was unsent; the placeholder replaces it by id."},
		{Type: model.EventTypingChanged, Name: "ChatTypingChangedEvent", Payload: chatshttp.ChatTypingData{},
			Summary: "CHA-19: the other member's typing state in a conversation; typing expires after 5 s without a refresh."},
		{Type: model.EventConversationRead, Name: "ChatConversationReadEvent", Payload: chatshttp.ChatReadData{},
			Summary: "CHA-17: a read receipt, the member's own included (other devices)."},
		{Type: model.EventCallChanged, Name: "ChatCallChangedEvent", Payload: chatshttp.ChatCallChangedData{},
			Summary: "CHA-118: the member's call events and video call switch changes."},
	}
}

// Port is the chats port (moderation, the notifications push gate, safety).
func (m *Module) Port() *port.Adapter {
	return port.New(
		biz.NewConversationState(m.store, m.deps), biz.NewResolvePhoto(m.store, m.deps), biz.NewIsViewing(m.store, m.deps),
		biz.NewUnreadSummary(m.store, m.deps), biz.NewCallRinging(m.store, m.deps), biz.NewMatchConversation(m.store, m.deps),
	)
}

// MetricSource is the MESSAGES and FIRST_MESSAGES metrics of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource {
	return port.NewMetrics(biz.NewAdminCounts(m.store, m.deps))
}

// UserDetailSection is the "chat" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection {
	return port.NewSection(biz.NewAdminCounts(m.store, m.deps))
}

// Export is the messages part of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) ([]biz.ExportMessage, error) {
	return biz.NewExport(m.store, m.deps).Run(ctx, userID)
}
