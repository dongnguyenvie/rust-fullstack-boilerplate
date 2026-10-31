// Package chats is 1-1 conversations between members, messages (text, photo), unsend, read
// receipts, typing and unread counts (chat.md), with their events on GET /v1/realtime. A
// conversation opens only when the ConversationGate allows the pair (P4.1, P4.2); its `chats`
// lane runs the retention.
package chats

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	adminport "api/module/admin/port"
	"api/module/chats/biz"
	"api/module/chats/model"
	"api/module/chats/port"
	"api/module/chats/storage"
	chatshttp "api/module/chats/transport/http"
	realtimeport "api/module/realtime/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Files are the private photo files (files).
	Files biz.Files
	// Blocks reports blocked pairs (safety).
	Blocks biz.Blocks
	// Members are the status, first name, locale and demo flag of members (users).
	Members biz.Members
	// Gate decides whether two members may open and use a conversation (P4.1, P4.2); the
	// product's rule, internal/app wires the default.
	Gate biz.ConversationGate
}

// AnyMember is the default Gate: any two members may talk (blocks and status are still checked).
type AnyMember = biz.AnyMember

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
			Files: p.Files, Blocks: p.Blocks, Members: p.Members, Gate: p.Gate,
		},
	}
}

// Register adds the operations under /v1/conversations, /v1/messages and /v1/chat-uploads.
func (m *Module) Register(api huma.API) {
	(&chatshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the `chats` lane: the daily retention (CHA-27, CHA-93).
func (m *Module) Jobs(r queue.Registry) {
	retention := biz.NewChatsRetention(m.store, m.deps)
	r.Register(model.JobRetention, func(ctx context.Context, _ queue.Job) error {
		return retention.Run(ctx)
	}, queue.WithTimeout(30*time.Minute))
	if err := r.Schedule(model.RetentionScheduleID, model.RetentionSchedule, model.JobRetention, nil); err != nil {
		m.deps.Log.Error("schedule chats retention", "err", err)
	}
	// gen:jobs
}

// RealtimeEvents implements realtimeport.Source: the four realtime events of chats.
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
	}
}

// Port is the chats port (moderation, the notifications push gate, safety).
func (m *Module) Port() *port.Adapter {
	return port.New(
		biz.NewConversationState(m.store, m.deps), biz.NewResolvePhoto(m.store, m.deps), biz.NewIsViewing(m.store, m.deps),
		biz.NewUnreadSummary(m.store, m.deps),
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
