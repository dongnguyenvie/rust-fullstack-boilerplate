// Package http is the REST surface of the chats module (conversations, messages, photos,
// presence), one file per operation, and the wire frames of its realtime events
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
	h.registerCreateConversation(api)
	h.registerUnreadSummary(api)
	h.registerConversation(api)
	h.registerMessages(api)
	h.registerCreateChatPhotoUpload(api)
	h.registerSendMessage(api)
	h.registerUnsendMessage(api)
	h.registerMarkConversationRead(api)
	h.registerSetTyping(api)
	h.registerSetConversationViewing(api)
	// gen:operations
}
