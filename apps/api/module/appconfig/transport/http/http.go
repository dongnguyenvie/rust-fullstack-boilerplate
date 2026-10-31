// Package http is the REST operations of the appconfig module.
package http

import (
	"context"
	nethttp "net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/appconfig/biz"
	"api/module/appconfig/model"
)

// Handler serves the appconfig operations.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

// Maintenance is the maintenance state.
type Maintenance struct {
	Enabled   bool       `json:"enabled"`
	MessageEn *string    `json:"messageEn"`
	MessageVi *string    `json:"messageVi"`
	EndsAt    *time.Time `json:"endsAt"`
}

func toMaintenance(m biz.Maintenance) Maintenance {
	return Maintenance{Enabled: m.Enabled, MessageEn: m.MessageEn, MessageVi: m.MessageVi, EndsAt: m.EndsAt}
}

// AppStatusInput is the input of appStatus.
type AppStatusInput struct {
	Platform enum.DevicePlatform `query:"platform" enum:"IOS,ANDROID,WEB"`
	Version  string              `query:"version" maxLength:"32" doc:"Build version, major.minor.patch"`
}

// AppStatusOutput is the output of appStatus.
type AppStatusOutput struct {
	Body struct {
		ForceUpdate bool        `json:"forceUpdate" doc:"The client is below the minimum version: block everything with an update screen (APP-22)"`
		SoftUpdate  bool        `json:"softUpdate" doc:"Below the latest version but still supported: dismissible banner (APP-23)"`
		Maintenance Maintenance `json:"maintenance"`
		StoreURL    *string     `json:"storeUrl"`
	}
}

// LegalDocument is one published document.
type LegalDocument struct {
	ID          string                 `json:"id"`
	Type        enum.LegalDocumentType `json:"type" enum:"TERMS,PRIVACY,COMMUNITY_GUIDELINES"`
	Locale      enum.Locale            `json:"locale" enum:"en,vi"`
	Version     string                 `json:"version"`
	Content     string                 `json:"content"`
	PublishedAt time.Time              `json:"publishedAt"`
}

func toLegal(d model.LegalDocument) LegalDocument {
	return LegalDocument{ID: d.ID, Type: d.Type, Locale: d.Locale, Version: d.Version, Content: d.Content, PublishedAt: d.PublishedAt}
}

// LegalDocumentInput is the input of legalDocument.
type LegalDocumentInput struct {
	Type   enum.LegalDocumentType `path:"type" enum:"TERMS,PRIVACY,COMMUNITY_GUIDELINES"`
	Locale enum.Locale            `query:"locale" enum:"en,vi" default:"en"`
}

// LegalDocumentOutput is the output of legalDocument.
type LegalDocumentOutput struct {
	Body struct {
		Document *LegalDocument `json:"document"`
	}
}

// LegalDocumentVersionsOutput is the output of legalDocumentVersions.
type LegalDocumentVersionsOutput struct {
	Body struct {
		Versions []biz.Version `json:"versions"`
	}
}

// AppConfig is the settings as the admin console sees them.
type AppConfig struct {
	MinVersionIos        *string     `json:"minVersionIos"`
	MinVersionAndroid    *string     `json:"minVersionAndroid"`
	LatestVersionIos     *string     `json:"latestVersionIos"`
	LatestVersionAndroid *string     `json:"latestVersionAndroid"`
	StoreURLIos          *string     `json:"storeUrlIos"`
	StoreURLAndroid      *string     `json:"storeUrlAndroid"`
	Maintenance          Maintenance `json:"maintenance"`
	UpdatedAt            time.Time   `json:"updatedAt"`
}

func (h *Handler) toConfig(c model.Snapshot) AppConfig {
	return AppConfig{
		MinVersionIos: c.MinVersionIos, MinVersionAndroid: c.MinVersionAndroid,
		LatestVersionIos: c.LatestVersionIos, LatestVersionAndroid: c.LatestVersionAndroid,
		StoreURLIos: c.StoreURLIos, StoreURLAndroid: c.StoreURLAndroid,
		Maintenance: toMaintenance(h.Svc.Maintenance(c)), UpdatedAt: c.UpdatedAt,
	}
}

// AdminAppConfigOutput is the output of adminAppConfig and adminUpdateAppConfig.
type AdminAppConfigOutput struct {
	Body struct {
		AppConfig AppConfig `json:"appConfig"`
	}
}

// AdminUpdateAppConfigBody changes the settings; an omitted field is left as is, an explicit null clears it.
type AdminUpdateAppConfigBody struct {
	MinVersionIos        Opt[string]    `json:"minVersionIos,omitempty" doc:"major.minor.patch"`
	MinVersionAndroid    Opt[string]    `json:"minVersionAndroid,omitempty"`
	LatestVersionIos     Opt[string]    `json:"latestVersionIos,omitempty"`
	LatestVersionAndroid Opt[string]    `json:"latestVersionAndroid,omitempty"`
	StoreURLIos          Opt[string]    `json:"storeUrlIos,omitempty"`
	StoreURLAndroid      Opt[string]    `json:"storeUrlAndroid,omitempty"`
	MaintenanceEnabled   Opt[bool]      `json:"maintenanceEnabled,omitempty"`
	MaintenanceMessageEn Opt[string]    `json:"maintenanceMessageEn,omitempty"`
	MaintenanceMessageVi Opt[string]    `json:"maintenanceMessageVi,omitempty"`
	MaintenanceEndsAt    Opt[time.Time] `json:"maintenanceEndsAt,omitempty"`
}

// AdminUpdateAppConfigInput is the input of adminUpdateAppConfig.
type AdminUpdateAppConfigInput struct {
	Body AdminUpdateAppConfigBody
}

// AdminPublishLegalDocumentInput is the input of adminPublishLegalDocument.
type AdminPublishLegalDocumentInput struct {
	Body struct {
		Type    enum.LegalDocumentType `json:"type" enum:"TERMS,PRIVACY,COMMUNITY_GUIDELINES"`
		Locale  enum.Locale            `json:"locale" enum:"en,vi"`
		Version string                 `json:"version" pattern:"^[A-Za-z0-9._-]{1,32}$" example:"2026-11-01"`
		Content string                 `json:"content" minLength:"1" maxLength:"200000"`
	}
}

// AdminPublishLegalDocumentOutput is the output of adminPublishLegalDocument.
type AdminPublishLegalDocumentOutput struct {
	Body struct {
		Document LegalDocument `json:"document"`
	}
}

func adminMeta(ctx context.Context) (string, biz.Meta, error) {
	a, ok := reqctx.AdminFrom(ctx)
	if !ok {
		return "", biz.Meta{}, apperror.Unauthenticated("admin sign-in required")
	}
	c := reqctx.ClientFrom(ctx)
	return a.AdminID, biz.Meta{IP: c.IP, UserAgent: c.UserAgent}, nil
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	admin := huma.Middlewares{
		h.Guards.AdminAuth(api),
		middleware.RequirePermission(api, enum.PermissionKeyAppConfigWrite),
	}

	huma.Register(api, huma.Operation{
		OperationID: "appStatus", Method: nethttp.MethodGet, Path: "/app/status",
		Summary: "Update and maintenance status of a client build (public)", Tags: []string{"appconfig"},
	}, func(ctx context.Context, in *AppStatusInput) (*AppStatusOutput, error) {
		st, err := h.Svc.AppStatus(ctx, in.Platform, in.Version)
		if err != nil {
			return nil, err
		}
		out := &AppStatusOutput{}
		out.Body.ForceUpdate, out.Body.SoftUpdate, out.Body.StoreURL = st.ForceUpdate, st.SoftUpdate, st.StoreURL
		out.Body.Maintenance = toMaintenance(st.Maintenance)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "legalDocument", Method: nethttp.MethodGet, Path: "/legal-documents/{type}",
		Summary: "Current legal document (public; falls back to English)", Tags: []string{"appconfig"},
	}, func(ctx context.Context, in *LegalDocumentInput) (*LegalDocumentOutput, error) {
		d, err := h.Svc.LegalDocument(ctx, in.Type, in.Locale)
		if err != nil {
			return nil, err
		}
		out := &LegalDocumentOutput{}
		if d != nil {
			l := toLegal(*d)
			out.Body.Document = &l
		}
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "legalDocumentVersions", Method: nethttp.MethodGet, Path: "/legal-documents",
		Summary: "Current version of each legal document (public)", Tags: []string{"appconfig"},
	}, func(ctx context.Context, _ *struct{}) (*LegalDocumentVersionsOutput, error) {
		vs, err := h.Svc.LegalVersions(ctx)
		if err != nil {
			return nil, err
		}
		out := &LegalDocumentVersionsOutput{}
		out.Body.Versions = vs
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminAppConfig", Method: nethttp.MethodGet, Path: "/admin/app-config",
		Summary: "App settings", Tags: []string{"admin-appconfig"}, Security: middleware.AdminSecurity, Middlewares: admin,
	}, func(ctx context.Context, _ *struct{}) (*AdminAppConfigOutput, error) {
		c, err := h.Svc.Current(ctx)
		if err != nil {
			return nil, err
		}
		out := &AdminAppConfigOutput{}
		out.Body.AppConfig = h.toConfig(c)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminUpdateAppConfig", Method: nethttp.MethodPatch, Path: "/admin/app-config",
		Summary: "Change app settings", Tags: []string{"admin-appconfig"}, Security: middleware.AdminSecurity, Middlewares: admin,
	}, func(ctx context.Context, in *AdminUpdateAppConfigInput) (*AdminAppConfigOutput, error) {
		actor, meta, err := adminMeta(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		c, err := h.Svc.Update(ctx, actor, biz.UpdateInput{
			MinVersionIos: b.MinVersionIos.Patch, MinVersionAndroid: b.MinVersionAndroid.Patch,
			LatestVersionIos: b.LatestVersionIos.Patch, LatestVersionAndroid: b.LatestVersionAndroid.Patch,
			StoreURLIos: b.StoreURLIos.Patch, StoreURLAndroid: b.StoreURLAndroid.Patch,
			MaintenanceEnabled: b.MaintenanceEnabled.Patch, MaintenanceMessageEn: b.MaintenanceMessageEn.Patch,
			MaintenanceMessageVi: b.MaintenanceMessageVi.Patch, MaintenanceEndsAt: b.MaintenanceEndsAt.Patch,
		}, meta)
		if err != nil {
			return nil, err
		}
		out := &AdminAppConfigOutput{}
		out.Body.AppConfig = h.toConfig(c)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminLegalDocument", Method: nethttp.MethodGet, Path: "/admin/legal-documents/{type}",
		Summary: "Current legal document in a locale, as the console edits it (falls back to English)", Tags: []string{"admin-appconfig"},
		Security: middleware.AdminSecurity, Middlewares: admin,
	}, func(ctx context.Context, in *LegalDocumentInput) (*LegalDocumentOutput, error) {
		d, err := h.Svc.LegalDocument(ctx, in.Type, in.Locale)
		if err != nil {
			return nil, err
		}
		out := &LegalDocumentOutput{}
		if d != nil {
			l := toLegal(*d)
			out.Body.Document = &l
		}
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminPublishLegalDocument", Method: nethttp.MethodPost, Path: "/admin/legal-documents",
		Summary: "Publish a legal document version", Tags: []string{"admin-appconfig"}, Security: middleware.AdminSecurity,
		Middlewares: admin, DefaultStatus: nethttp.StatusCreated,
	}, func(ctx context.Context, in *AdminPublishLegalDocumentInput) (*AdminPublishLegalDocumentOutput, error) {
		actor, meta, err := adminMeta(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		d, err := h.Svc.Publish(ctx, actor, biz.PublishInput{Type: b.Type, Locale: b.Locale, Version: b.Version, Content: b.Content}, meta)
		if err != nil {
			return nil, err
		}
		out := &AdminPublishLegalDocumentOutput{}
		out.Body.Document = toLegal(d)
		return out, nil
	})

	// gen:operations
}

// exempt are the operations that stay open during maintenance and for outdated builds (the app
// must be able to explain itself).
var exempt = map[string]bool{"appStatus": true, "legalDocument": true, "legalDocumentVersions": true}

// Gate is a huma middleware for every operation (APP-25, APP-26): MAINTENANCE while maintenance
// is on, UPGRADE_REQUIRED for a client below the minimum (headers `x-platform`, `x-app-version`).
// Staff operations (/v1/admin/...) and the exempt operations pass.
func (h *Handler) Gate(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		op := ctx.Operation()
		if op == nil || exempt[op.OperationID] || strings.HasPrefix(op.Path, "/v1/admin/") {
			next(ctx)
			return
		}
		p := enum.DevicePlatform(strings.ToUpper(strings.TrimSpace(ctx.Header("x-platform"))))
		if p == "" {
			p = enum.DevicePlatform(strings.ToUpper(strings.TrimSpace(ctx.Header("x-app-platform"))))
		}
		if p != enum.DevicePlatformIos && p != enum.DevicePlatformAndroid && p != enum.DevicePlatformWeb {
			p = ""
		}
		if err := h.Svc.Gate(ctx.Context(), p, strings.TrimSpace(ctx.Header("x-app-version"))); err != nil {
			e := apperror.From(err)
			_ = huma.WriteErr(api, ctx, e.Status, e.Message, e)
			return
		}
		next(ctx)
	}
}
