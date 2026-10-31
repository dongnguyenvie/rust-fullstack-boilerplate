package http

import (
	"encoding/json"
	"io"
	nethttp "net/http"

	"github.com/gin-gonic/gin"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/module/subscriptions/biz"
)

// webhookBodyMax bounds a store notification body.
const webhookBodyMax = 1 << 20

// RegisterWebhooks mounts the store webhooks (no member auth, excluded from the OpenAPI document):
//   - POST /webhooks/app-store : App Store Server Notifications v2 `{ signedPayload }` (SUB-12),
//     signed by Apple; a forged or unsigned payload is 401;
//   - POST /webhooks/google-play : Real-time Developer Notifications over Pub/Sub push (SUB-12),
//     with a Google-signed JWT; a malformed message is 400.
//
// Anything else that fails is a 5xx so the store retries.
func (h *Handler) RegisterWebhooks(r gin.IRouter) {
	r.POST("/webhooks/app-store", h.appStore)
	r.POST("/webhooks/google-play", h.googlePlay)
}

func unauthorized(c *gin.Context) {
	problem.Write(c, nil, apperror.Unauthenticated("unauthorized"))
}

func isInvalid(err error) bool {
	return apperror.From(err).Code == apperror.CodeInvalidPurchase
}

// pubSubPush is the Pub/Sub push envelope of a Real-time Developer Notification.
type pubSubPush struct {
	Message *struct {
		Data        string `json:"data"`
		MessageID   string `json:"messageId"`
		PublishTime string `json:"publishTime,omitempty"`
	} `json:"message"`
	Subscription string `json:"subscription,omitempty"`
}

func (h *Handler) appStore(c *gin.Context) {
	var body struct {
		SignedPayload string `json:"signedPayload"`
	}
	raw, err := io.ReadAll(io.LimitReader(c.Request.Body, webhookBodyMax))
	if err != nil || json.Unmarshal(raw, &body) != nil || body.SignedPayload == "" {
		unauthorized(c)
		return
	}
	if err := h.subscriptions().HandleAppStoreNotification(c.Request.Context(), body.SignedPayload); err != nil {
		if isInvalid(err) {
			unauthorized(c)
			return
		}
		problem.Write(c, h.Deps.Log, err)
		return
	}
	c.JSON(nethttp.StatusOK, gin.H{})
}

func (h *Handler) googlePlay(c *gin.Context) {
	if !h.subscriptions().VerifyPlayPush(c.Request.Context(), c.GetHeader("Authorization")) {
		unauthorized(c)
		return
	}
	var body pubSubPush
	raw, err := io.ReadAll(io.LimitReader(c.Request.Body, webhookBodyMax))
	if err != nil || json.Unmarshal(raw, &body) != nil {
		problem.Write(c, nil, apperror.BadRequest(apperror.CodeBadRequest, "malformed message"))
		return
	}
	if err := h.subscriptions().HandlePlayPush(c.Request.Context(), playPushOf(body)); err != nil {
		if isInvalid(err) {
			problem.Write(c, nil, apperror.BadRequest(apperror.CodeBadRequest, "malformed message"))
			return
		}
		problem.Write(c, h.Deps.Log, err)
		return
	}
	c.JSON(nethttp.StatusOK, gin.H{})
}

// playPushOf is the message of a push; an envelope without one is an empty (invalid) push.
func playPushOf(b pubSubPush) biz.PlayPush {
	if b.Message == nil {
		return biz.PlayPush{}
	}
	return biz.PlayPush{MessageID: b.Message.MessageID, Data: b.Message.Data}
}
