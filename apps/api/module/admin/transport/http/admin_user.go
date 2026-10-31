package http

import (
	"context"
	"net/http"
	"reflect"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

type userPath struct {
	ID string `path:"id" format:"uuid"`
}

// UserDetail is the detail page: one entry per section, by section name. The OpenAPI schema of
// Sections is built from the sections' shapes, see userDetailResponses.
type UserDetail struct {
	ID       string         `json:"id"`
	Sections map[string]any `json:"sections" doc:"Account, member, profile, photos, subscription, activity, reports, sanctions, ban list and sessions: one entry per providing module"`
}

func (h *Handler) registerAdminUser(api huma.API) {
	uc := biz.NewGetUserDetail(h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminUser", Method: http.MethodGet, Path: "/admin/users/{id}", Tags: []string{tagUsers},
		Summary:     "Member detail (user:read), one section per providing module",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyUserRead),
		Responses:   h.userDetailResponses(api),
	}, func(ctx context.Context, in *userPath) (*httpx.Output[UserDetail], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		d, err := uc.Run(ctx, a, in.ID)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(UserDetail{ID: d.ID, Sections: d.Sections}, nil)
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
	for _, sec := range h.Deps.Sections {
		sections.Properties[sec.Name()] = reg.Schema(reflect.TypeOf(sec.Shape()), true, "")
		sections.Required = append(sections.Required, sec.Name())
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
