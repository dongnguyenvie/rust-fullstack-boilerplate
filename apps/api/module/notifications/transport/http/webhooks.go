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

// webhooks are the plain routes' use cases.
type webhooks struct {
	unsubscribe *biz.Unsubscribe
	events      *biz.ProviderEvent
	sns         *biz.VerifySNS
}

// RegisterWebhooks mounts the plain routes for mail clients and the email provider (no member auth,
// excluded from the OpenAPI document):
//   - POST /email/unsubscribe?token= : RFC 8058 one-click (MKT-14), body List-Unsubscribe=One-Click;
//   - POST /email/events : provider events (MKT-17, MKT-18), shared secret header;
//   - POST /email/events/ses : Amazon SES events through SNS (MKT-20), SNS signature.
func (h *Handler) RegisterWebhooks(r gin.IRouter) {
	w := webhooks{
		unsubscribe: biz.NewUnsubscribe(h.Store, h.Deps),
		events:      biz.NewProviderEvent(h.Store, h.Deps),
		sns:         biz.NewVerifySNS(h.Deps),
	}
	r.POST("/email/unsubscribe", w.oneClick)
	r.POST("/email/events", w.providerEvents)
	r.POST("/email/events/ses", w.sesEvents)
}

func fail(c *gin.Context) {
	problem.Write(c, nil, apperror.Unauthenticated("unauthorized"))
}

func (w webhooks) oneClick(c *gin.Context) {
	m := biz.Meta{IP: c.ClientIP(), UserAgent: c.Request.UserAgent()}
	if err := w.unsubscribe.Run(c.Request.Context(), c.Query("token"), enum.MarketingConsentSourceOneClick, m); err != nil {
		if apperror.From(err).Code == apperror.CodeInvalidUnsubscribeToken {
			fail(c)
			return
		}
		problem.Write(c, nil, err)
		return
	}
	c.Status(nethttp.StatusOK)
}

func (w webhooks) providerEvents(c *gin.Context) {
	if !w.events.Authorized(c.GetHeader("x-email-webhook-secret")) {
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
		if err := w.events.Run(c.Request.Context(), ev); err != nil {
			problem.Write(c, nil, err)
			return
		}
	}
	c.JSON(nethttp.StatusOK, gin.H{})
}

// sesEvents: SNS posts JSON as text/plain, so the body is read raw.
func (w webhooks) sesEvents(c *gin.Context) {
	if !w.sns.Enabled() {
		fail(c)
		return
	}
	raw, err := io.ReadAll(io.LimitReader(c.Request.Body, snsBodyMax+1))
	if err != nil || len(raw) > snsBodyMax {
		fail(c)
		return
	}
	var env biz.SNSEnvelope
	if json.Unmarshal(raw, &env) != nil || !w.sns.Run(c.Request.Context(), env) {
		fail(c)
		return
	}
	ctx := c.Request.Context()
	switch env.Type {
	case "SubscriptionConfirmation":
		if err := w.sns.Confirm(ctx, env); err != nil {
			problem.Write(c, nil, err)
			return
		}
	case "Notification":
		for _, ev := range biz.SNSEvents(env) {
			if err := w.events.Run(ctx, ev); err != nil {
				problem.Write(c, nil, err)
				return
			}
		}
	}
	c.JSON(nethttp.StatusOK, gin.H{})
}
