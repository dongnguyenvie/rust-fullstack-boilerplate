package middleware

import (
	"context"
	"errors"
	"strings"
	"sync"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/common/ids"
	"api/common/reqctx"
	"api/component/audit"
	"api/internal/enum"
)

// Security scheme names in the OpenAPI document.
const (
	SchemeMember = "memberBearer"
	SchemeAdmin  = "adminBearer"
)

// MemberSecurity and AdminSecurity go in huma.Operation.Security of protected operations.
var (
	MemberSecurity = []map[string][]string{{SchemeMember: {}}}
	AdminSecurity  = []map[string][]string{{SchemeAdmin: {}}}
)

// MemberValidator checks a member access token (implemented by the auth module). It returns an
// *apperror.Error for a refusal (SESSION_REVOKED, ACCOUNT_BANNED, ...).
type MemberValidator interface {
	ValidateMemberToken(ctx context.Context, token string) (reqctx.Member, error)
}

// AdminValidator checks an admin access token (implemented by the admin module).
type AdminValidator interface {
	ValidateAdminToken(ctx context.Context, token string) (reqctx.Admin, error)
}

// Guards hands the validators to operations. The auth and admin modules bind theirs in New; the
// guard reads them per request, so the order of modules.go does not matter.
type Guards struct {
	mu     sync.RWMutex
	member MemberValidator
	admin  AdminValidator
}

// NewGuards returns guards with no validator bound.
func NewGuards() *Guards { return &Guards{} }

// BindMember sets the member validator.
func (g *Guards) BindMember(v MemberValidator) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.member = v
}

// BindAdmin sets the admin validator.
func (g *Guards) BindAdmin(v AdminValidator) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.admin = v
}

var errNoValidator = errors.New("middleware: no validator bound")

func bearer(header string) (string, bool) {
	const prefix = "bearer "
	if len(header) <= len(prefix) || !strings.EqualFold(header[:len(prefix)], prefix) {
		return "", false
	}
	return strings.TrimSpace(header[len(prefix):]), true
}

func (g *Guards) authMember(ctx context.Context, header string) (context.Context, error) {
	token, ok := bearer(header)
	if !ok {
		return ctx, apperror.Unauthenticated("missing bearer token")
	}
	g.mu.RLock()
	v := g.member
	g.mu.RUnlock()
	if v == nil {
		return ctx, apperror.Internal(errNoValidator)
	}
	m, err := v.ValidateMemberToken(ctx, token)
	if err != nil {
		return ctx, err
	}
	return reqctx.WithMember(ctx, m), nil
}

func (g *Guards) authAdmin(ctx context.Context, header string) (context.Context, error) {
	token, ok := bearer(header)
	if !ok {
		return ctx, apperror.Unauthenticated("missing bearer token")
	}
	g.mu.RLock()
	v := g.admin
	g.mu.RUnlock()
	if v == nil {
		return ctx, apperror.Internal(errNoValidator)
	}
	a, err := v.ValidateAdminToken(ctx, token)
	if err != nil {
		return ctx, err
	}
	return reqctx.WithAdmin(ctx, a), nil
}

var (
	denialMu     sync.RWMutex
	denialWriter audit.Writer
)

// BindDenialAudit sets the audit writer that records every refusal of RequirePermission as a
// permission_denied row (ADM-6, ADM-15). Without one, a refusal is only answered.
func BindDenialAudit(w audit.Writer) {
	denialMu.Lock()
	defer denialMu.Unlock()
	denialWriter = w
}

// auditDenied writes the permission_denied row; a failed write never changes the answer.
func auditDenied(ctx context.Context, a reqctx.Admin, operation string, perms []enum.PermissionKey) {
	denialMu.RLock()
	w := denialWriter
	denialMu.RUnlock()
	if w == nil {
		return
	}
	required := make([]string, 0, len(perms))
	for _, p := range perms {
		required = append(required, string(p))
	}
	c := reqctx.ClientFrom(ctx)
	_ = w.Write(context.WithoutCancel(ctx), audit.Event{
		ID: ids.New(), ActorID: a.AdminID, Action: "permission_denied", EntityType: "AdminAccount",
		EntityID: a.AdminID, RequestID: reqctx.RequestID(ctx), CreatedAt: time.Now(),
		ActorIP: c.IP, UserAgent: c.UserAgent,
		AfterState: map[string]any{"operation": operation, "required": required},
	})
}

func permitted(ctx context.Context, operation string, perms []enum.PermissionKey) error {
	a, ok := reqctx.AdminFrom(ctx)
	if !ok {
		return apperror.Unauthenticated("admin sign-in required")
	}
	for _, p := range perms {
		if !enum.RoleName(a.Role).Grants(p) {
			auditDenied(ctx, a, operation, perms)
			return apperror.Forbidden(apperror.CodePermissionRequired, "")
		}
	}
	return nil
}

// Huma middlewares (per operation: huma.Operation.Middlewares).

// humaFail writes err through huma, whose error constructor (problem.Install) renders it.
func humaFail(api huma.API, ctx huma.Context, err error) {
	e := apperror.From(err)
	_ = huma.WriteErr(api, ctx, e.Status, e.Message, e)
}

// MemberAuth requires a valid member token; the member is then in reqctx.MemberFrom.
func (g *Guards) MemberAuth(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		c, err := g.authMember(ctx.Context(), ctx.Header("Authorization"))
		if err != nil {
			humaFail(api, ctx, err)
			return
		}
		next(huma.WithContext(ctx, c))
	}
}

// AdminAuth requires a valid admin token; the admin is then in reqctx.AdminFrom.
func (g *Guards) AdminAuth(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		c, err := g.authAdmin(ctx.Context(), ctx.Header("Authorization"))
		if err != nil {
			humaFail(api, ctx, err)
			return
		}
		next(huma.WithContext(ctx, c))
	}
}

// RequirePermission refuses with PERMISSION_REQUIRED unless the admin's role grants every perm.
// It runs after AdminAuth.
func RequirePermission(api huma.API, perms ...enum.PermissionKey) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		if err := permitted(ctx.Context(), ctx.Operation().OperationID, perms); err != nil {
			humaFail(api, ctx, err)
			return
		}
		next(ctx)
	}
}

// Gin middlewares, for plain routes outside huma (webhooks, redirects).

// GinMemberAuth is MemberAuth for a Gin route.
func (g *Guards) GinMemberAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, err := g.authMember(c.Request.Context(), c.GetHeader("Authorization"))
		if err != nil {
			problem.Write(c, nil, err)
			return
		}
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}

// GinAdminAuth is AdminAuth for a Gin route.
func (g *Guards) GinAdminAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, err := g.authAdmin(c.Request.Context(), c.GetHeader("Authorization"))
		if err != nil {
			problem.Write(c, nil, err)
			return
		}
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}

// GinRequirePermission is RequirePermission for a Gin route.
func GinRequirePermission(perms ...enum.PermissionKey) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := permitted(c.Request.Context(), c.FullPath(), perms); err != nil {
			problem.Write(c, nil, err)
			return
		}
		c.Next()
	}
}
