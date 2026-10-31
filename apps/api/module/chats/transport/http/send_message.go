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
		Text            string `json:"text,omitempty" doc:"Text message; exactly one of text, photoUploadId, gifId and voiceUploadId. Length is checked after trimming (CHA-6)"`
		PhotoUploadID   string `json:"photoUploadId,omitempty" format:"uuid" doc:"A createChatPhotoUpload id, uploaded"`
		GifID           string `json:"gifId,omitempty" maxLength:"64" doc:"CHA-73: provider GIF id from trendingGifs / searchGifs"`
		VoiceUploadID   string `json:"voiceUploadId,omitempty" format:"uuid" doc:"CHA-82: a createChatVoiceUpload id, uploaded"`
		VoiceDurationMs int    `json:"voiceDurationMs,omitempty" doc:"CHA-80: required with voiceUploadId"`
		VoiceWaveform   []int  `json:"voiceWaveform,omitempty" maxItems:"200" doc:"CHA-83: up to 48 samples 0–100; clamped and trimmed by the server"`
		Confirmed       bool   `json:"confirmed,omitempty" doc:"CHA-60: Send anyway after CONFIRM_REQUIRED"`
	}
}

func (h *Handler) registerSendMessage(api huma.API) {
	uc := biz.NewSendMessage(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "sendMessage", Method: http.MethodPost, Path: "/conversations/{conversationId}/messages",
		Summary: "CHA-5..9: text, photo, GIF or voice note; idempotent on clientMessageId; rate limited (CHA-30..32); CONFIRM_REQUIRED (CHA-60)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *SendMessageInput) (*httpx.Output[ChatMessageOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		m, err := uc.Run(ctx, id, biz.SendInput{
			ConversationID: in.ConversationID, ClientMessageID: b.ClientMessageID, Text: b.Text, PhotoUploadID: b.PhotoUploadID,
			GifID: b.GifID, VoiceUploadID: b.VoiceUploadID, VoiceDurationMs: b.VoiceDurationMs, VoiceWaveform: b.VoiceWaveform,
			Confirmed: b.Confirmed,
		})
		return httpx.Wrap(ChatMessageOutputBody{Message: chatMessageOf(m)}, err)
	})
}
