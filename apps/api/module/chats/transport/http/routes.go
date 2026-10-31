// Package http is the REST surface of the chats module (conversations, messages, media, GIFs,
// presence, video calls), one file per operation, and the wire frames of its realtime events
// (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/chats/biz"
)

const tag = "chats"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerConversations(api)
	h.registerUnreadSummary(api)
	h.registerConversation(api)
	h.registerMessages(api)
	h.registerIcebreakers(api)
	h.registerMatchConversation(api)
	h.registerTrendingGifs(api)
	h.registerSearchGifs(api)
	h.registerCreateChatPhotoUpload(api)
	h.registerCreateChatVoiceUpload(api)
	h.registerSendMessage(api)
	h.registerUnsendMessage(api)
	h.registerMarkConversationRead(api)
	h.registerSetTyping(api)
	h.registerSetConversationViewing(api)
	h.registerSetVideoCalls(api)
	h.registerStartCall(api)
	h.registerActiveCall(api)
	h.registerAnswerCall(api)
	h.registerDeclineCall(api)
	h.registerEndCall(api)
	h.registerJoinCall(api)
	h.registerKeepCallAlive(api)
	// gen:operations
}
