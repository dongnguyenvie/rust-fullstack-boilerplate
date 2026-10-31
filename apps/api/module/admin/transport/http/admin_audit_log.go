package http

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

type auditInput struct {
	paging.Input
	ActorID      string    `query:"actorId" format:"uuid"`
	TargetUserID string    `query:"targetUserId" format:"uuid"`
	Action       string    `query:"action" maxLength:"100" doc:"An action value such as user.ban or permission_denied"`
	From         time.Time `query:"from" doc:"Created at or after (RFC 3339)"`
	To           time.Time `query:"to" doc:"Created at or before (RFC 3339)"`
}

// AuditEntry is one entry of the log as the console reads it.
type AuditEntry struct {
	ID           string          `json:"id"`
	ActorID      *string         `json:"actorId"`
	ActorEmail   *string         `json:"actorEmail"`
	Action       string          `json:"action" doc:"A value such as user.ban or permission_denied"`
	EntityType   string          `json:"entityType"`
	EntityID     *string         `json:"entityId"`
	TargetUserID *string         `json:"targetUserId"`
	Before       json.RawMessage `json:"before" type:"object" nullable:"true"`
	After        json.RawMessage `json:"after" type:"object" nullable:"true"`
	RequestID    *string         `json:"requestId"`
	CreatedAt    time.Time       `json:"createdAt"`
}

func auditEntryOf(r biz.AuditRow) AuditEntry {
	return AuditEntry{
		ID: r.ID, ActorID: r.ActorID, ActorEmail: r.ActorEmail, Action: r.Action, EntityType: r.EntityType,
		EntityID: r.EntityID, TargetUserID: r.TargetUserID, Before: rawJSON(r.Before), After: rawJSON(r.After),
		RequestID: r.RequestID, CreatedAt: r.CreatedAt,
	}
}

func rawJSON(s *string) json.RawMessage {
	if s == nil {
		return json.RawMessage("null")
	}
	return json.RawMessage(*s)
}

func (h *Handler) registerAdminAuditLog(api huma.API) {
	uc := biz.NewListAuditLog(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminAuditLog", Method: http.MethodGet, Path: "/admin/audit-log", Tags: []string{tagAudit},
		Summary:     "Audit log, newest first (audit:read)",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyAuditRead),
	}, func(ctx context.Context, in *auditInput) (*httpx.Output[paging.Page[AuditEntry]], error) {
		f := biz.AuditFilter{ActorID: in.ActorID, TargetUserID: in.TargetUserID, Action: in.Action}
		if !in.From.IsZero() {
			f.From = &in.From
		}
		if !in.To.IsZero() {
			f.To = &in.To
		}
		page, err := uc.Run(ctx, f, in.Input)
		if err != nil {
			return nil, err
		}
		data := make([]AuditEntry, len(page.Data))
		for i, r := range page.Data {
			data[i] = auditEntryOf(r)
		}
		return httpx.Wrap(paging.Page[AuditEntry]{Data: data, PageInfo: page.PageInfo}, nil)
	})
}
