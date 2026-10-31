package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// SendMessageInput is the input of sendMessage.
type SendMessageInput struct {
	ConversationPath
	Body struct {
		ClientMessageID string `json:"clientMessageId" minLength:"1" maxLength:"64" doc:"CHA-9: client-generated, the same on every retry"`
		Text            string `json:"text,omitempty" doc:"Text message; exactly one of text and photoUploadId. Length is checked after trimming (CHA-6)"`
		PhotoUploadID   string `json:"photoUploadId,omitempty" format:"uuid" doc:"A createChatPhotoUpload id, uploaded"`
	}
}

func (h *Handler) registerSendMessage(api huma.API) {
	uc := biz.NewSendMessage(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "sendMessage", Method: http.MethodPost, Path: "/conversations/{conversationId}/messages",
		Summary: "CHA-5..9: text or photo; idempotent on clientMessageId; rate limited (CHA-30, CHA-31); NOT_FOUND outside an open conversation of the caller (CHA-29)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *SendMessageInput) (*httpx.Output[ChatMessageOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		m, err := uc.Run(ctx, id, biz.SendInput{
			ConversationID: in.ConversationID, ClientMessageID: b.ClientMessageID, Text: b.Text, PhotoUploadID: b.PhotoUploadID,
		})
		return httpx.Wrap(ChatMessageOutputBody{Message: chatMessageOf(m)}, err)
	})
}
