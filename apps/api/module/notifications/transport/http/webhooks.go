package http

import (
	"encoding/json"
	"io"
	nethttp "net/http"

	"github.com/gin-gonic/gin"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/internal/enum"
	"api/module/notifications/biz"
	"api/module/notifications/model"
)

// snsBodyMax caps an SNS envelope.
const snsBodyMax = 256 * 1024

// RegisterWebhooks mounts the plain routes for mail clients and the email provider (no member auth,
// excluded from the OpenAPI document):
//   - POST /email/unsubscribe?token= : RFC 8058 one-click (MKT-14), body List-Unsubscribe=One-Click;
//   - POST /email/events : provider events (MKT-17, MKT-18), shared secret header;
//   - POST /email/events/ses : Amazon SES events through SNS (MKT-20), SNS signature.
func (h *Handler) RegisterWebhooks(r gin.IRouter) {
	r.POST("/email/unsubscribe", h.oneClick)
	r.POST("/email/events", h.events)
	r.POST("/email/events/ses", h.sesEvents)
}

func fail(c *gin.Context) {
	problem.Write(c, nil, apperror.Unauthenticated("unauthorized"))
}

func (h *Handler) oneClick(c *gin.Context) {
	m := biz.Meta{IP: c.ClientIP(), UserAgent: c.Request.UserAgent()}
	if err := h.Svc.Unsubscribe(c.Request.Context(), c.Query("token"), enum.MarketingConsentSourceOneClick, m); err != nil {
		if apperror.From(err).Code == apperror.CodeInvalidUnsubscribeToken {
			fail(c)
			return
		}
		problem.Write(c, nil, err)
		return
	}
	c.Status(nethttp.StatusOK)
}

func (h *Handler) events(c *gin.Context) {
	if !h.Svc.WebhookAuthorized(c.GetHeader("x-email-webhook-secret")) {
		fail(c)
		return
	}
	raw, err := io.ReadAll(io.LimitReader(c.Request.Body, snsBodyMax))
	if err != nil {
		problem.Write(c, nil, apperror.BadRequest(apperror.CodeBadRequest, "unreadable body"))
		return
	}
	var list []model.ProviderEvent
	if json.Unmarshal(raw, &list) != nil {
		var one model.ProviderEvent
		if json.Unmarshal(raw, &one) == nil {
			list = []model.ProviderEvent{one}
		}
	}
	for _, ev := range list {
		if ev.Type != "bounce" && ev.Type != "complaint" && ev.Type != "open" {
			continue
		}
		if err := h.Svc.HandleProviderEvent(c.Request.Context(), ev); err != nil {
			problem.Write(c, nil, err)
			return
		}
	}
	c.JSON(nethttp.StatusOK, gin.H{})
}

// sesEvents: SNS posts JSON as text/plain, so the body is read raw.
func (h *Handler) sesEvents(c *gin.Context) {
	if !h.Svc.SNSEnabled() {
		fail(c)
		return
	}
	raw, err := io.ReadAll(io.LimitReader(c.Request.Body, snsBodyMax+1))
	if err != nil || len(raw) > snsBodyMax {
		fail(c)
		return
	}
	var env biz.SNSEnvelope
	if json.Unmarshal(raw, &env) != nil || !h.Svc.VerifySNS(c.Request.Context(), env) {
		fail(c)
		return
	}
	ctx := c.Request.Context()
	switch env.Type {
	case "SubscriptionConfirmation":
		if err := h.Svc.ConfirmSNSSubscription(ctx, env); err != nil {
			problem.Write(c, nil, err)
			return
		}
	case "Notification":
		for _, ev := range biz.SNSEvents(env) {
			if err := h.Svc.HandleProviderEvent(ctx, ev); err != nil {
				problem.Write(c, nil, err)
				return
			}
		}
	}
	c.JSON(nethttp.StatusOK, gin.H{})
}
