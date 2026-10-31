// Package reqctx carries per-request values (request id, client, signed-in member or admin) in a
// context.Context, so biz code reads them without importing the HTTP layer.
package reqctx

import "context"

type key int

const (
	keyRequestID key = iota
	keyClient
	keyMember
	keyAdmin
)

// Client is who sent the request.
type Client struct {
	IP        string
	UserAgent string
}

// Member is the signed-in member of a request (set by middleware.MemberAuth).
type Member struct {
	UserID    string
	SessionID string
	Status    string
}

// Admin is the signed-in staff account of a request (set by middleware.AdminAuth).
type Admin struct {
	AdminID   string
	SessionID string
	Role      string
}

// WithRequestID returns ctx carrying id.
func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, keyRequestID, id)
}

// RequestID is the id of the request, or "".
func RequestID(ctx context.Context) string {
	id, _ := ctx.Value(keyRequestID).(string)
	return id
}

// WithClient returns ctx carrying the client.
func WithClient(ctx context.Context, c Client) context.Context {
	return context.WithValue(ctx, keyClient, c)
}

// ClientFrom is the client of the request (zero when unset).
func ClientFrom(ctx context.Context) Client {
	c, _ := ctx.Value(keyClient).(Client)
	return c
}

// WithMember returns ctx carrying the signed-in member.
func WithMember(ctx context.Context, m Member) context.Context {
	return context.WithValue(ctx, keyMember, m)
}

// MemberFrom is the signed-in member, if any.
func MemberFrom(ctx context.Context) (Member, bool) {
	m, ok := ctx.Value(keyMember).(Member)
	return m, ok
}

// WithAdmin returns ctx carrying the signed-in admin.
func WithAdmin(ctx context.Context, a Admin) context.Context {
	return context.WithValue(ctx, keyAdmin, a)
}

// AdminFrom is the signed-in admin, if any.
func AdminFrom(ctx context.Context) (Admin, bool) {
	a, ok := ctx.Value(keyAdmin).(Admin)
	return a, ok
}
