package http

import (
	"context"
	"net/http"
	"reflect"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/paging"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
	"api/module/admin/port"
)

type auditInput struct {
	paging.Input
	ActorID      string    `query:"actorId" format:"uuid"`
	TargetUserID string    `query:"targetUserId" format:"uuid"`
	Action       string    `query:"action" maxLength:"100" doc:"An action value such as user.ban or permission_denied"`
	From         time.Time `query:"from" doc:"Created at or after (RFC 3339)"`
	To           time.Time `query:"to" doc:"Created at or before (RFC 3339)"`
}

type metricsInput struct {
	From     string              `query:"from" format:"date" doc:"First business day, inclusive (ADM-40)"`
	To       string              `query:"to" format:"date" doc:"Last business day, inclusive; not after today"`
	Metrics  []enum.AdminMetric  `query:"metrics" minItems:"1" enum:"DAU,WAU,MAU,SIGN_UPS,ONBOARDING_COMPLETIONS,SWIPES,MATCHES,FIRST_MESSAGES,MESSAGES,REPORTS,BANS,ACTIVE_SUBSCRIPTIONS,REVENUE" doc:"Repeat the parameter per metric"`
	Platform enum.DevicePlatform `query:"platform" enum:"IOS,ANDROID,WEB" doc:"Applies to DAU and sign-ups only (ADM-45)"`
}

type usersInput struct {
	paging.Input
	Query         string                `query:"query" maxLength:"254" doc:"Member id, first name (prefix), email or Google/Apple subject (the last two need user:read_private)"`
	Status        enum.MemberStatus     `query:"status" enum:"ONBOARDING,ACTIVE,PAUSED,HIDDEN,SUSPENDED,BANNED,DELETED"`
	Tier          enum.SubscriptionTier `query:"tier" enum:"FREE,PLUS,GOLD,PLATINUM"`
	Flagged       string                `query:"flagged" enum:"true,false" doc:"Has an unresolved automatic flag"`
	HasOpenReport string                `query:"hasOpenReport" enum:"true,false"`
}

type userPath struct {
	ID string `path:"id" format:"uuid"`
}

func (h *Handler) registerConsole(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "adminAuditLog", Method: http.MethodGet, Path: "/admin/audit-log", Tags: []string{tagAudit},
		Summary:     "Audit log, newest first (audit:read)",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyAuditRead),
	}, func(ctx context.Context, in *auditInput) (*output[paging.Page[biz.AuditEntry]], error) {
		f := biz.AuditFilter{ActorID: in.ActorID, TargetUserID: in.TargetUserID, Action: in.Action}
		if !in.From.IsZero() {
			f.From = &in.From
		}
		if !in.To.IsZero() {
			f.To = &in.To
		}
		return wrap(h.Audit.List(ctx, f, in.Input))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminMetrics", Method: http.MethodGet, Path: "/admin/metrics", Tags: []string{tagMetrics},
		Summary:     "Metrics dashboard (metrics:read; revenue also needs revenue:read)",
		Description: "Reads the nightly daily_metrics rows for the range and the equally long range before it.",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyMetricsRead),
	}, func(ctx context.Context, in *metricsInput) (*output[biz.MetricsReport], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		return wrap(h.Metrics.Report(ctx, a, biz.MetricsQuery{
			From: in.From, To: in.To, Metrics: in.Metrics, Platform: in.Platform,
		}))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminUsers", Method: http.MethodGet, Path: "/admin/users", Tags: []string{tagUsers},
		Summary:     "Search members (user:read); the email is masked without user:read_private",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyUserRead),
	}, func(ctx context.Context, in *usersInput) (*output[paging.Page[port.UserListItem]], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		return wrap(h.Users.Search(ctx, a, port.UserSearch{
			Query: in.Query, Status: in.Status, Tier: in.Tier, Flagged: flag(in.Flagged),
			HasOpenReport: flag(in.HasOpenReport), Page: in.Input,
		}))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminUser", Method: http.MethodGet, Path: "/admin/users/{id}", Tags: []string{tagUsers},
		Summary:     "Member detail (user:read), one section per providing module",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyUserRead),
		Responses:   h.userDetailResponses(api),
	}, func(ctx context.Context, in *userPath) (*output[biz.UserDetail], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		return wrap(h.Users.Detail(ctx, a, in.ID))
	})
}

// userDetailResponses types the sections of adminUser: each provider's shape becomes a named
// component, composed into the response (huma keeps a schema that is already set).
func (h *Handler) userDetailResponses(api huma.API) map[string]*huma.Response {
	reg := api.OpenAPI().Components.Schemas
	sections := &huma.Schema{Type: huma.TypeObject, Properties: map[string]*huma.Schema{}, AdditionalProperties: false}
	named := func(name string, s *huma.Schema) *huma.Schema {
		reg.Map()[name] = s
		return &huma.Schema{Ref: "#/components/schemas/" + name}
	}
	for _, sec := range h.Users.SectionShapes() {
		sections.Properties[sec.Name] = reg.Schema(reflect.TypeOf(sec.Shape), true, "")
		sections.Required = append(sections.Required, sec.Name)
	}
	body := &huma.Schema{
		Type: huma.TypeObject, AdditionalProperties: false, Required: []string{"id", "sections"},
		Properties: map[string]*huma.Schema{
			"id":       {Type: huma.TypeString, Format: "uuid"},
			"sections": named("AdminUserSections", sections),
		},
	}
	return map[string]*huma.Response{"200": {
		Description: "Member detail",
		Content:     map[string]*huma.MediaType{"application/json": {Schema: named("AdminUserDetail", body)}},
	}}
}

// flag reads an optional boolean query parameter (huma has no pointer parameters).
func flag(v string) *bool {
	if v == "" {
		return nil
	}
	b := v == "true"
	return &b
}
