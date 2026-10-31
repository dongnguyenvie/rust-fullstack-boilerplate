package app

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humagin"
	"github.com/gin-gonic/gin"
	"go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/internal/platform"
	"api/middleware"
)

// Version of the API contract (info.version of the OpenAPI document).
const Version = "1.0.0"

// BasePath of every module operation.
const BasePath = "/v1"

// humaConfig is the OpenAPI 3.1 document: /openapi.json, /openapi.yaml, docs at /docs, the two
// bearer schemes, no `$schema` links in bodies (a plain contract for the client generator).
func humaConfig() huma.Config {
	cfg := huma.DefaultConfig("API", Version)
	cfg.CreateHooks = nil
	cfg.OpenAPIPath = "/openapi"
	cfg.DocsPath = "/docs"
	cfg.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		middleware.SchemeMember: {Type: "http", Scheme: "bearer", BearerFormat: "JWT", Description: "Member access token"},
		middleware.SchemeAdmin:  {Type: "http", Scheme: "bearer", BearerFormat: "JWT", Description: "Admin access token"},
	}
	cfg.OnAddOperation = append(cfg.OnAddOperation, checkOperation)
	return cfg
}

// NewHTTP builds the Gin engine and the huma API, registers /healthz, /v1/realtime and every module.
func NewHTTP(d platform.Deps, hub http.Handler, mods []Module) (*gin.Engine, huma.API) {
	gin.SetMode(gin.ReleaseMode)
	problem.Install(d.Log)

	r := gin.New()
	r.HandleMethodNotAllowed = true
	r.Use(
		middleware.Recover(d.Log),
		middleware.RequestContext(d.Config.TrustProxyHops),
		otelgin.Middleware(d.Config.Obs.ServiceName),
		middleware.AccessLog(d.Log),
		middleware.CORS(d.Config.CORSAllowedOrigin),
	)
	r.NoRoute(func(c *gin.Context) { problem.Write(c, d.Log, apperror.NotFound("no such route")) })
	r.NoMethod(func(c *gin.Context) {
		problem.Write(c, d.Log, apperror.New(http.StatusMethodNotAllowed, apperror.CodeMethodNotAllowed, ""))
	})

	api := humagin.New(r, humaConfig())
	registerHealth(api)

	v1 := huma.NewGroup(api, BasePath)
	ginV1 := r.Group(BasePath)
	registerRealtime(api, ginV1, d, hub)
	for _, m := range mods {
		m.Register(v1)
		if gm, ok := m.(GinModule); ok {
			gm.RegisterGin(ginV1)
		}
	}
	return r, api
}

type healthOutput struct {
	Body struct {
		Status string `json:"status" example:"ok" doc:"Always ok while the process serves requests"`
	}
}

func registerHealth(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "healthz",
		Method:      http.MethodGet,
		Path:        "/healthz",
		Summary:     "Liveness probe",
		Tags:        []string{"health"},
	}, func(context.Context, *struct{}) (*healthOutput, error) {
		out := &healthOutput{}
		out.Body.Status = "ok"
		return out, nil
	})
}

// OpenAPI registers every module on a fresh API for the document only (cmd/openapi).
func OpenAPI(d platform.Deps) huma.API {
	mods := modules(d)
	for _, m := range mods {
		m.Jobs(noJobs{})
	}
	_, api := NewHTTP(d, nil, mods)
	return api
}

// registerRealtime mounts the WebSocket endpoint (a plain Gin route: huma cannot upgrade) and
// documents it. The event payloads are added to its 101 response as the modules define them.
func registerRealtime(api huma.API, r gin.IRouter, d platform.Deps, hub http.Handler) {
	if hub != nil {
		r.GET("/realtime", d.Guards.GinMemberAuthWS(), gin.WrapH(hub))
	}
	api.OpenAPI().AddOperation(&huma.Operation{
		OperationID: "realtime",
		Method:      http.MethodGet,
		Path:        BasePath + "/realtime",
		Summary:     "Realtime events (WebSocket)",
		Description: "Upgrades to a WebSocket. Authenticate with the Authorization header or, from a " +
			"browser, the `token` query parameter (member access token). Every frame is a JSON " +
			"envelope `{ type, data }`.",
		Tags:     []string{"realtime"},
		Security: middleware.MemberSecurity,
		Parameters: []*huma.Param{{
			Name: "token", In: "query", Description: "Member access token, for clients that cannot set headers",
			Schema: &huma.Schema{Type: huma.TypeString},
		}},
		Responses: map[string]*huma.Response{
			"101": {Description: "Switching protocols"},
			"401": {Description: "Unauthenticated", Content: map[string]*huma.MediaType{
				problem.ContentType: {Schema: &huma.Schema{Ref: "#/components/schemas/Problem"}},
			}},
		},
	})
}
