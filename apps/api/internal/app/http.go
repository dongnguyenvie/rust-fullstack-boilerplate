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

// NewHTTP builds the Gin engine and the huma API, registers /healthz and every module (the realtime
// module mounts /v1/realtime).
func NewHTTP(d platform.Deps, mods []Module) (*gin.Engine, huma.API) {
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
	for _, m := range mods {
		if g, ok := m.(gater); ok {
			v1.UseMiddleware(g.Gate(api))
		}
	}
	for _, m := range mods {
		m.Register(v1)
		if gm, ok := m.(GinModule); ok {
			gm.RegisterGin(ginV1)
		}
	}
	return r, api
}

// gater is implemented by the module that installs the maintenance / force-update gate (APP-25,
// APP-26) on the /v1 group.
type gater interface {
	Gate(api huma.API) func(huma.Context, func(huma.Context))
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
	_, api := NewHTTP(d, mods)
	return api
}
