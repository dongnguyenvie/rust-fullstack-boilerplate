// Package http is the REST operations and webhooks of the notifications module.
package http

import (
	"context"
	nethttp "net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/middleware"
	"api/module/notifications/biz"
	"api/module/notifications/model"
)

// Handler serves the notifications operations.
type Handler struct {
	Svc       *biz.Service
	Guards    *middleware.Guards
	RateLimit ratelimit.Limiter
}

// NotificationPreferences are the per-type push toggles (NTF-13).
type NotificationPreferences struct {
	NewMatch       bool `json:"newMatch"`
	NewMessage     bool `json:"newMessage"`
	SuperLike      bool `json:"superLike"`
	AccountUpdates bool `json:"accountUpdates"`
}

func toPreferences(p model.Preferences) NotificationPreferences {
	return NotificationPreferences{NewMatch: p.NewMatch, NewMessage: p.NewMessage, SuperLike: p.SuperLike, AccountUpdates: p.AccountUpdates}
}

// OKOutput is the output of an operation that answers {ok}.
type OKOutput struct {
	Body struct {
		OK bool `json:"ok"`
	}
}

// RegisterPushTokenInput is the input of registerPushToken (NTF-7: after sign-in and once the OS permission is granted).
type RegisterPushTokenInput struct {
	Body struct {
		Token    string              `json:"token" minLength:"1" maxLength:"300" doc:"Expo push token"`
		DeviceID string              `json:"deviceId" minLength:"1" maxLength:"200"`
		Platform enum.DevicePlatform `json:"platform" enum:"IOS,ANDROID,WEB"`
	}
}

// UnregisterPushTokenInput is the input of unregisterPushToken.
type UnregisterPushTokenInput struct {
	Token string `query:"token" minLength:"1" maxLength:"300"`
}

// NotificationPreferencesOutput is the output of notificationPreferences and updateNotificationPreferences.
type NotificationPreferencesOutput struct {
	Body struct {
		Preferences NotificationPreferences `json:"preferences"`
	}
}

// UpdateNotificationPreferencesInput is the input of updateNotificationPreferences: only the given toggles change.
type UpdateNotificationPreferencesInput struct {
	Body struct {
		NewMatch       *bool `json:"newMatch,omitempty"`
		NewMessage     *bool `json:"newMessage,omitempty"`
		SuperLike      *bool `json:"superLike,omitempty"`
		AccountUpdates *bool `json:"accountUpdates,omitempty"`
	}
}

// MarketingConsent is the marketing email consent of a member.
type MarketingConsent struct {
	OptIn     bool                         `json:"optIn"`
	ChangedAt *time.Time                   `json:"changedAt"`
	Source    *enum.MarketingConsentSource `json:"source" enum:"SETTINGS,ONBOARDING,UNSUBSCRIBE_LINK,ONE_CLICK,BOUNCE,COMPLAINT"`
}

// MarketingEmailConsentOutput is the output of marketingEmailConsent and setMarketingEmailOptIn.
type MarketingEmailConsentOutput struct {
	Body struct {
		Consent MarketingConsent `json:"consent"`
	}
}

// SetMarketingEmailOptInInput is the input of setMarketingEmailOptIn.
type SetMarketingEmailOptInInput struct {
	Body struct {
		OptIn  bool                        `json:"optIn"`
		Source enum.MarketingConsentSource `json:"source" enum:"SETTINGS,ONBOARDING"`
	}
}

// UnsubscribeMarketingEmailInput is the input of unsubscribeMarketingEmail (no session: the signed token is the authority, MKT-16).
type UnsubscribeMarketingEmailInput struct {
	Body struct {
		Token string `json:"token" minLength:"1" maxLength:"200"`
	}
}

func member(ctx context.Context) (reqctx.Member, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return m, apperror.Unauthenticated("sign-in required")
	}
	return m, nil
}

func meta(ctx context.Context) biz.Meta {
	c := reqctx.ClientFrom(ctx)
	return biz.Meta{IP: c.IP, UserAgent: c.UserAgent}
}

func ok() *OKOutput {
	out := &OKOutput{}
	out.Body.OK = true
	return out
}

func toConsent(c biz.ConsentState) MarketingConsent {
	return MarketingConsent{OptIn: c.OptIn, ChangedAt: c.ChangedAt, Source: c.Source}
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}

	huma.Register(api, huma.Operation{
		OperationID: "registerPushToken", Method: nethttp.MethodPost, Path: "/push-tokens",
		Summary: "Register this device's push token", Tags: []string{"notifications"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, in *RegisterPushTokenInput) (*OKOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		if err := h.Svc.RegisterPushToken(ctx, m.UserID, b.Token, b.DeviceID, b.Platform); err != nil {
			return nil, err
		}
		return ok(), nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "unregisterPushToken", Method: nethttp.MethodDelete, Path: "/push-tokens",
		Summary: "Remove a push token", Tags: []string{"notifications"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, in *UnregisterPushTokenInput) (*OKOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		if err := h.Svc.UnregisterPushToken(ctx, m.UserID, in.Token); err != nil {
			return nil, err
		}
		return ok(), nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "notificationPreferences", Method: nethttp.MethodGet, Path: "/notification-preferences",
		Summary: "Push toggles per notification type", Tags: []string{"notifications"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, _ *struct{}) (*NotificationPreferencesOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		p, err := h.Svc.Preferences(ctx, m.UserID)
		if err != nil {
			return nil, err
		}
		out := &NotificationPreferencesOutput{}
		out.Body.Preferences = toPreferences(p)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "updateNotificationPreferences", Method: nethttp.MethodPatch, Path: "/notification-preferences",
		Summary: "Change push toggles", Tags: []string{"notifications"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, in *UpdateNotificationPreferencesInput) (*NotificationPreferencesOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		p, err := h.Svc.UpdatePreferences(ctx, m.UserID, biz.PreferencesPatch{
			NewMatch: b.NewMatch, NewMessage: b.NewMessage, SuperLike: b.SuperLike, AccountUpdates: b.AccountUpdates,
		})
		if err != nil {
			return nil, err
		}
		out := &NotificationPreferencesOutput{}
		out.Body.Preferences = toPreferences(p)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "marketingEmailConsent", Method: nethttp.MethodGet, Path: "/marketing-email-consent",
		Summary: "Marketing email consent", Tags: []string{"notifications"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, _ *struct{}) (*MarketingEmailConsentOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		c, err := h.Svc.Consent(ctx, m.UserID)
		if err != nil {
			return nil, err
		}
		out := &MarketingEmailConsentOutput{}
		out.Body.Consent = toConsent(c)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "setMarketingEmailOptIn", Method: nethttp.MethodPut, Path: "/marketing-email-consent",
		Summary: "Opt in or out of marketing email", Tags: []string{"notifications"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, in *SetMarketingEmailOptInInput) (*MarketingEmailConsentOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		c, err := h.Svc.SetConsent(ctx, m.UserID, in.Body.OptIn, in.Body.Source, meta(ctx))
		if err != nil {
			return nil, err
		}
		out := &MarketingEmailConsentOutput{}
		out.Body.Consent = toConsent(c)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "unsubscribeMarketingEmail", Method: nethttp.MethodPost, Path: "/marketing-email-unsubscriptions",
		Summary: "Unsubscribe with the signed link token (public)", Tags: []string{"notifications"},
		Middlewares: huma.Middlewares{middleware.RateLimit(api, h.RateLimit, middleware.RateRule{
			Key: "marketing.unsubscribe", Rule: ratelimit.Rule{Limit: 30, Window: time.Hour},
		})},
	}, func(ctx context.Context, in *UnsubscribeMarketingEmailInput) (*OKOutput, error) {
		if err := h.Svc.Unsubscribe(ctx, in.Body.Token, enum.MarketingConsentSourceUnsubscribeLink, meta(ctx)); err != nil {
			return nil, err
		}
		return ok(), nil
	})

	// gen:operations
}
