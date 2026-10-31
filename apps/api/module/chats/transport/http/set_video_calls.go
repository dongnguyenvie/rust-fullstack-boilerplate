package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// SetVideoCallsInput is the input of setVideoCalls.
type SetVideoCallsInput struct {
	ConversationPath
	Body struct {
		Enabled bool `json:"enabled"`
	}
}

// SetVideoCallsOutputBody is the body of setVideoCalls.
type SetVideoCallsOutputBody struct {
	VideoCalls ChatVideoCallSettings `json:"videoCalls"`
}

func (h *Handler) registerSetVideoCalls(api huma.API) {
	uc := biz.NewSetVideoCalls(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "setVideoCalls", Method: http.MethodPut, Path: "/conversations/{conversationId}/video-calls",
		Summary: "CHA-100..102: my video call switch in one conversation", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *SetVideoCallsInput) (*httpx.Output[SetVideoCallsOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, id, in.ConversationID, in.Body.Enabled)
		return httpx.Wrap(SetVideoCallsOutputBody{VideoCalls: chatVideoCallSettingsOf(v)}, err)
	})
}
