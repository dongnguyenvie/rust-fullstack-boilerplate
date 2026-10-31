// Package chats is conversations per match, messages (text, photo, GIF, voice), unsend, read
// receipts, typing, unread counts, icebreakers, the "Are you sure?" classifier and video calls
// (chat.md), with their events on GET /v1/realtime. It opens a conversation on
// matches.created and closes it, with its calls, on matches.unmatched.
package chats

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/module/chats/biz"
	"api/module/chats/model"
	"api/module/chats/port"
	"api/module/chats/provider"
	"api/module/chats/storage"
	chatshttp "api/module/chats/transport/http"
	filesport "api/module/files/port"
	realtimeport "api/module/realtime/port"
)

// Module is the chats module.
type Module struct {
	d       platform.Deps
	svc     *biz.Service
	handler *chatshttp.Handler
}

// New builds the module; files is the files module's port, blocks and profiles the providers of
// blocked pairs (safety) and public profile cards (profiles).
func New(d platform.Deps, files filesport.Files, blocks biz.BlockChecker, profiles biz.Profiles) *Module {
	svc := biz.New(biz.Deps{
		Store: storage.New(d.DB), Files: files, Blocks: blocks, Profiles: profiles,
		Gifs: gifs(d), Video: video(d), Classifier: classifier(d),
		Cache: d.Cache, RateLimit: d.RateLimit, PubSub: d.PubSub, Realtime: d.Realtime, Jobs: d.Jobs,
		Analytics: d.Analytics, Clock: d.Clock, Log: d.Log,
	})
	return &Module{d: d, svc: svc, handler: &chatshttp.Handler{Svc: svc, Guards: d.Guards}}
}

// gifs is CHA-70: GIPHY with a server-side key; the stub serves placeholders in dev.
func gifs(d platform.Deps) biz.GifProvider {
	if d.Config.Chat.GiphyAPIKey != "" {
		return provider.NewGiphy(d.Config.Chat.GiphyAPIKey, d.Log)
	}
	return provider.NewStubGifs()
}

// video is CHA-104, CHA-106: LiveKit when a server is configured; the stub runs the flow without
// media in dev.
func video(d platform.Deps) biz.VideoProvider {
	c := d.Config.Chat
	if c.LiveKitURL != "" {
		return provider.NewLiveKit(c.LiveKitURL, c.LiveKitAPIKey, c.LiveKitAPISecret, d.Log)
	}
	return provider.StubVideo{}
}

// classifier is CHA-63: the word list by default; `http` adds the scoring service.
func classifier(d platform.Deps) biz.Classifier {
	words := provider.NewWordList()
	c := d.Config.Chat
	if c.OffensiveTextProvider == "http" {
		return provider.NewHTTPClassifier(words, c.OffensiveTextURL, c.OffensiveTextThreshold, d.Log)
	}
	return words
}

// Port is the module for other modules (moderation, notifications, matches).
func (m *Module) Port() port.Chats { return m.svc.Port() }

// Metrics is the admin MetricSource of the module (MESSAGES, FIRST_MESSAGES).
func (m *Module) Metrics() biz.MetricSource { return m.svc.Metrics() }

// UserDetail is the admin UserDetailSection of the module.
func (m *Module) UserDetail() biz.UserDetailSection { return m.svc.UserDetail() }

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the chats lane (call timeouts, retention) and starts the match event listeners.
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobCallTimeout, m.svc.HandleCallTimeout, queue.WithAttempts(3), queue.WithBackoff(5*time.Second))
	r.Register(model.JobRetention, m.svc.HandleRetention, queue.WithTimeout(30*time.Minute))
	if err := r.Schedule(model.RetentionScheduleID, model.RetentionSchedule, model.JobRetention, nil); err != nil {
		m.d.Log.Error("schedule chats retention", "err", err)
	}
	// The OpenAPI dump has no database and must not subscribe.
	if m.d.DB != nil {
		if err := m.svc.Listen(context.Background()); err != nil {
			m.d.Log.Error("chats: subscribing to events failed", "err", err)
		}
	}
	// gen:jobs
}

// RealtimeEvents implements realtimeport.Source: the five realtime events of chats.
func (m *Module) RealtimeEvents() []realtimeport.Event {
	return []realtimeport.Event{
		{Type: model.EventMessageAdded, Name: "ChatMessageAddedEvent", Payload: biz.ChatMessageData{},
			Summary: "CHA-13: a new message in one of the member's conversations, the member's own sends included (other devices)."},
		{Type: model.EventMessageUnsent, Name: "ChatMessageUnsentEvent", Payload: biz.ChatMessageData{},
			Summary: "CHA-92: a message was unsent; the placeholder replaces it by id."},
		{Type: model.EventTypingChanged, Name: "ChatTypingChangedEvent", Payload: biz.ChatTypingData{},
			Summary: "CHA-19: the other member's typing state in a conversation; typing expires after 5 s without a refresh."},
		{Type: model.EventConversationRead, Name: "ChatConversationReadEvent", Payload: biz.ChatReadData{},
			Summary: "CHA-17: a read receipt, the member's own included (other devices)."},
		{Type: model.EventCallChanged, Name: "ChatCallChangedEvent", Payload: biz.ChatCallChangedData{},
			Summary: "CHA-118: the member's call events and video call switch changes."},
	}
}
