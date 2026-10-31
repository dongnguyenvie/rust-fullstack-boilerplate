package app

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humagin"
	"github.com/gin-gonic/gin"
	"go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"
	"gorm.io/gorm"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/component/cache"
	"api/internal/platform"
	"api/middleware"
)

// Version of the API contract (info.version of the OpenAPI document).
const Version = "1.0.0"

// BasePath of every module operation.
const BasePath = "/v1"

// noDeadline are the routes without the request deadline (ENG-575): the realtime socket lives on,
// and the provider webhooks answer what their provider expects (ENG-57).
var noDeadline = []string{BasePath + "/realtime", BasePath + "/webhooks", BasePath + "/email/events"}

// humaConfig is the OpenAPI 3.1 document: /openapi.json, /openapi.yaml, docs at /docs, the two
// bearer schemes, no `$schema` links in bodies (a plain contract for the client generator).
func humaConfig(docs bool) huma.Config {
	cfg := huma.DefaultConfig("API", Version)
	cfg.CreateHooks = nil
	cfg.OpenAPIPath = "/openapi"
	cfg.DocsPath = "/docs"
	cfg.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		middleware.SchemeMember: {Type: "http", Scheme: "bearer", BearerFormat: "JWT", Description: "Member access token"},
		middleware.SchemeAdmin:  {Type: "http", Scheme: "bearer", BearerFormat: "JWT", Description: "Admin access token"},
	}
	if !docs {
		// Production serves the contract only with PUBLIC_API_DOCS=true.
		cfg.DocsPath = ""
		cfg.OpenAPIPath = ""
	}
	cfg.OnAddOperation = append(cfg.OnAddOperation, checkOperation)
	return cfg
}

// NewHTTP builds the Gin engine and the huma API, registers /healthz (Run adds /readyz) and every module (the realtime
// module mounts /v1/realtime).
func NewHTTP(d platform.Deps, mods []Module) (*gin.Engine, huma.API) {
	gin.SetMode(gin.ReleaseMode)
	problem.Install(d.Log)

	r := gin.New()
	r.HandleMethodNotAllowed = true
	r.Use(
		// RequestContext first, so a panic's log line carries the request id.
		middleware.RequestContext(d.Config.TrustProxyHops),
		middleware.Recover(d.Log),
		middleware.RequestTimeout(d.Config.RequestTimeout(), noDeadline...),
		otelgin.Middleware(d.Config.Obs.ServiceName),
		middleware.AccessLog(d.Log),
		middleware.CORS(d.Config.CORSAllowedOrigin),
	)
	r.NoRoute(func(c *gin.Context) { problem.Write(c, d.Log, apperror.NotFound("no such route")) })
	r.NoMethod(func(c *gin.Context) {
		problem.Write(c, d.Log, apperror.New(http.StatusMethodNotAllowed, apperror.CodeMethodNotAllowed, ""))
	})

	api := humagin.New(r, humaConfig(!d.Config.IsProduction() || d.Config.PublicAPIDocs))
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

// readyCheckTimeout bounds each dependency ping of /readyz.
const readyCheckTimeout = time.Second

// readiness is the /readyz probe (ENG-575): 200 when a database ping and a cache ping each answer
// within a second, 503 otherwise and from the moment the shutdown starts. It is a plain route,
// outside the OpenAPI contract, like a load balancer sees it.
type readiness struct {
	db       *gorm.DB
	cache    cache.Cache
	log      *slog.Logger
	stopping atomic.Bool
}

func newReadiness(d platform.Deps) *readiness {
	return &readiness{db: d.DB, cache: d.Cache, log: d.Log}
}

// register mounts GET /readyz on r.
func (rd *readiness) register(r gin.IRouter) { r.GET("/readyz", rd.serve) }

// stop turns the probe to 503 for good (the first step of the shutdown).
func (rd *readiness) stop() { rd.stopping.Store(true) }

func (rd *readiness) serve(c *gin.Context) {
	if rd.stopping.Load() {
		problem.Write(c, nil, apperror.New(http.StatusServiceUnavailable, apperror.CodeTemporarilyUnavailable, "shutting down"))
		return
	}
	if err := rd.check(c.Request.Context()); err != nil {
		rd.log.WarnContext(c.Request.Context(), "not ready", "err", err)
		problem.Write(c, nil, apperror.New(http.StatusServiceUnavailable, apperror.CodeTemporarilyUnavailable, "not ready"))
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

// check pings the database and the cache, each within readyCheckTimeout.
func (rd *readiness) check(ctx context.Context) error {
	var errs []error
	if rd.db != nil {
		sqlDB, err := rd.db.DB()
		if err == nil {
			pctx, cancel := context.WithTimeout(ctx, readyCheckTimeout)
			err = sqlDB.PingContext(pctx)
			cancel()
		}
		if err != nil {
			errs = append(errs, errors.Join(errors.New("database"), err))
		}
	}
	if rd.cache != nil {
		pctx, cancel := context.WithTimeout(ctx, readyCheckTimeout)
		// A miss is an answer; only an error (driver down, deadline) is not ready.
		_, _, err := rd.cache.Get(pctx, "readyz")
		cancel()
		if err != nil {
			errs = append(errs, errors.Join(errors.New("cache"), err))
		}
	}
	return errors.Join(errs...)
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
