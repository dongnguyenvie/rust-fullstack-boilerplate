package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// MatchConversationInput is the input of matchConversation.
type MatchConversationInput struct {
	MatchID string `path:"id" format:"uuid"`
}

// ChatMatchSummary is the conversation part of a match row (MAT-21).
type ChatMatchSummary struct {
	ConversationID *string      `json:"conversationId" doc:"Null once the match has ended"`
	LastMessage    *ChatMessage `json:"lastMessage" doc:"Null for a new match with no message yet (MAT-20)"`
	UnreadCount    int          `json:"unreadCount"`
}

func (h *Handler) registerMatchConversation(api huma.API) {
	uc := biz.NewMatchConversation(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "matchConversation", Method: http.MethodGet, Path: "/matches/{id}/conversation",
		Summary: "MAT-21: the conversation, last message and unread count of a match", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *MatchConversationInput) (*httpx.Output[ChatMatchSummary], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		sum, err := uc.Run(ctx, id, in.MatchID)
		return httpx.Wrap(ChatMatchSummary{ConversationID: sum.ConversationID, LastMessage: chatMessagePtrOf(sum.LastMessage), UnreadCount: sum.UnreadCount}, err)
	})
}
